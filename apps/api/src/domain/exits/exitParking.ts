import type { ExitReceipt } from '@palier/shared-types';
import type { PaymentAuthorizer } from '../entries/PaymentAuthorizer.ts';
import { elapsedMinutesBetween, stayAmount, stayLines } from '../pricing/priceParkingSessionAt.ts';
import type { ExitableSession, ExitIdentification, ExitRepository, PaidExit } from './ExitRepository.ts';
import type { Clock } from '../time/Clock.ts';
import { takePayment } from './takePayment.ts';

export interface ExitRequest {
  readonly sessionId: string;
  readonly driverId: string;
  readonly clock: Clock;
}

export type ExitRefusal = 'not-found' | 'entry-not-confirmed' | 'closed' | 'gate-unavailable' | 'payments-unavailable' | 'lot-busy';

// left: this request took the money and opened the barrier; already: an earlier one did, and its receipt stands; capture-pending: the
// barrier is open but Stripe could not be reached, so the capture and the surplus are retried and the receipt follows.
export type ExitOutcome =
  | { readonly outcome: 'left' | 'already'; readonly receipt: ExitReceipt }
  | { readonly outcome: 'capture-pending' }
  | { readonly outcome: ExitRefusal };

// What closing a session with its payment needs: the web exit has no driver to find a session by, so it brings its own (#57).
export type ExitClosings = Pick<ExitRepository, 'close' | 'closeWithPendingCapture'>;

export interface ExitSettlement {
  readonly exits: ExitClosings;
  // Null when the server has no Stripe key: the exit then stops before it takes anything.
  readonly payments: PaymentAuthorizer | null;
}

export interface ExitDependencies extends ExitSettlement {
  readonly exits: ExitRepository;
}

// Capture, then close and open (docs/03, sequence C). When Stripe cannot take the capture, or cannot say whether it took the surplus, the
// barrier opens anyway: the session closes with the payment pending and the retry takes the same amounts later (decisions 026 and 027).
export async function exitParking(dependencies: ExitDependencies, request: ExitRequest): Promise<ExitOutcome> {
  const session = await dependencies.exits.findForExit(request.sessionId, request.driverId);
  if (session === null) {
    return { outcome: 'not-found' };
  }
  return leaveSession(dependencies, session, { clock: request.clock, identification: 'APP', exitGateId: session.exitGateId });
}

// A session already paid answers its receipt and one already pending says so again: a repeated exit never captures twice.
export function leaveSession(dependencies: ExitSettlement, session: ExitableSession, settings: ExitSettings): Promise<ExitOutcome> {
  const refusal = refusalFor(session);
  if (refusal !== null) {
    return Promise.resolve({ outcome: refusal });
  }
  if (session.paidExit !== null) {
    return Promise.resolve({ outcome: 'already', receipt: receiptOf(session, session.paidExit) });
  }
  if (session.state === 'CLOSED_CAPTURE_PENDING') {
    return Promise.resolve({ outcome: 'capture-pending' });
  }
  return payAndClose(dependencies, session, settings);
}

// Where and how the exit happens: the tap uses the lot's exit gate, a reader the gate that read the vehicle. The clock is read once for
// the price and the exit time, and once more when Stripe confirms the capture.
export interface ExitSettings {
  readonly clock: Clock;
  readonly identification: ExitIdentification;
  readonly exitGateId: string | null;
}

export async function payAndClose({ exits, payments }: ExitSettlement, session: ExitableSession, { clock, identification, exitGateId }: ExitSettings): Promise<ExitOutcome> {
  if (exitGateId === null) {
    return { outcome: 'gate-unavailable' };
  }
  if (payments === null || session.paymentIntentId === null) {
    return { outcome: 'payments-unavailable' };
  }
  const now = clock();
  const billedCents = stayAmount(session.pricing, elapsedMinutesBetween(session.enteredAt, now));
  const amountCents = Math.min(session.authorizedCents, billedCents);
  // Only what the hold cannot cover is a surplus, however much a capture of an earlier tap already took.
  const pending = { exitGateId, identification, exitedAt: now, pendingCaptureCents: amountCents, pendingSurplusCents: billedCents - amountCents };
  const taken = await takePayment(payments, clock, { sessionId: session.id, paymentIntentId: session.paymentIntentId, amountCents, surplusCents: pending.pendingSurplusCents });
  if (taken.outcome !== 'paid') {
    return leaveWithCapturePending(exits, session, pending);
  }
  const { capturedAt, ...paid } = taken.payment;
  return closePaid(exits, session, { exitGateId, identification, capturedAt, exit: { exitedAt: now, ...paid } });
}

interface PaidLeave {
  readonly exitGateId: string;
  readonly identification: ExitIdentification;
  readonly capturedAt: Date;
  readonly exit: PaidExit;
}

async function closePaid(exits: ExitClosings, session: ExitableSession, leave: PaidLeave): Promise<ExitOutcome> {
  const closed = await exits.close({ sessionId: session.id, lotId: session.lotId, ...leave });
  if (closed.outcome === 'lot-busy') {
    return closed;
  }
  // A request that lost the race gets the winner's receipt; the capture was one and the same (Stripe's idempotency key).
  if (closed.exit === null) {
    return { outcome: 'capture-pending' };
  }
  return { outcome: closed.outcome === 'closed' ? 'left' : 'already', receipt: receiptOf(session, closed.exit) };
}

interface PendingLeave {
  readonly exitGateId: string;
  readonly identification: ExitIdentification;
  readonly exitedAt: Date;
  readonly pendingCaptureCents: number;
  readonly pendingSurplusCents: number;
}

// Funds are already held at entry (Q38): the driver is not kept inside for Stripe's outage.
async function leaveWithCapturePending(exits: ExitClosings, session: ExitableSession, leave: PendingLeave): Promise<ExitOutcome> {
  const closed = await exits.closeWithPendingCapture({ sessionId: session.id, lotId: session.lotId, ...leave });
  return closed.outcome === 'lot-busy' ? { outcome: 'lot-busy' } : { outcome: 'capture-pending' };
}

function refusalFor(session: ExitableSession): ExitRefusal | null {
  if (session.state === 'CREATED') {
    return 'entry-not-confirmed';
  }
  // A session an operator closed at its last proof had its card hold cancelled: nothing is ever captured on it (decision 043).
  return session.state === 'CANCELLED' || session.state === 'CLOSED_BY_STAFF' ? 'closed' : null;
}

export function receiptOf(session: Pick<ExitableSession, 'enteredAt' | 'pricing'>, { exitedAt, capturedCents, surplusPaidCents, unpaidCents }: PaidExit): ExitReceipt {
  const durationMinutes = elapsedMinutesBetween(session.enteredAt, exitedAt);
  const increments = Math.max(1, Math.ceil(durationMinutes / session.pricing.incrementMinutes));
  const lines = stayLines(session.pricing, durationMinutes);
  return {
    exitedAt: exitedAt.toISOString(),
    durationMinutes,
    increments,
    incrementCents: session.pricing.incrementCents,
    totalCents: capturedCents + surplusPaidCents,
    capped: lines.length === 0 && capturedCents !== increments * session.pricing.incrementCents,
    lines,
    unpaidCents,
  };
}
