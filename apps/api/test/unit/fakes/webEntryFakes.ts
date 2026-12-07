import type { WebCheckout } from '@palier/shared-types';
import type { EntryGateRepository } from '../../../src/domain/entries/EntryGateRepository.ts';
import type { EntryPolicy } from '../../../src/domain/payments/EntryPolicy.ts';
import { systemClock, type Clock } from '../../../src/domain/time/Clock.ts';
import { WebEntryAdmission } from '../../../src/domain/webEntries/WebEntryAdmission.ts';
import type { WebEntryRouteDependencies } from '../../../src/http/web/webEntryRoutes.ts';
import { FakeGateCommander, FakePaymentAuthorizer } from './entryFakes.ts';
import { FakeEntryGateRepository, STRICT_POLICY } from './entryGateFakes.ts';
import type { AuthorizedWalletHold, PreparedWalletHold, WalletHoldRequest, WalletPayments } from '../../../src/domain/webEntries/WalletPayments.ts';
import { WebEntryRefusedError } from '../../../src/domain/webEntries/WebEntryRefusedError.ts';
import type { WebSessionDraft, WebSessionOpening, WebSessionRepository } from '../../../src/domain/webEntries/WebSessionRepository.ts';
import { fakeSessionId, type Journal } from './fakeParkingSessions.ts';

const PARKING_DEMO_SPOTS = ['A-1', 'A-2', 'A-3'];

// The intent id the fake wallet prepares first; any other id is one Stripe never authorized for this entry.
export const VISITOR_INTENT = 'pi_visitor_1';

export class FakeWalletPayments implements WalletPayments {
  readonly checkout: WebCheckout = { kind: 'stripe', publishableKey: 'pk_test_palier' };
  readonly prepared: WalletHoldRequest[] = [];
  readonly #authorized = new Map<string, WalletHoldRequest>();
  readonly #journal: Journal;
  // Set to stand in for a visitor who closed the wallet sheet: the intent exists, nothing is authorized.
  authorizes = true;

  constructor(journal: Journal = []) {
    this.#journal = journal;
  }

  prepare(request: WalletHoldRequest): Promise<PreparedWalletHold> {
    this.#journal.push('prepare-hold');
    const paymentIntentId = `pi_visitor_${this.prepared.push(request)}`;
    if (this.authorizes) {
      this.#authorized.set(paymentIntentId, request);
    }
    return Promise.resolve({ paymentIntentId, clientSecret: `${paymentIntentId}_secret` });
  }

  findAuthorized(paymentIntentId: string, expected: WalletHoldRequest): Promise<AuthorizedWalletHold | null> {
    this.#journal.push('find-hold');
    const authorized = this.#authorized.get(paymentIntentId);
    const matches = authorized?.gateId === expected.gateId && authorized.amountCents === expected.amountCents;
    return Promise.resolve(matches ? { customerId: 'cus_visitor', cardLast4: '4242' } : null);
  }
}

interface FakeWebSession {
  readonly id: string;
  readonly spot: string;
  state: 'CREATED' | 'CANCELLED';
}

function assignedSpot(spot: string) {
  const [aisleCode = ''] = spot.split('-');
  return { number: spot, levelCode: 'P1', aisleCode };
}

export class FakeWebSessionRepository implements WebSessionRepository {
  readonly drafts: WebSessionDraft[] = [];
  readonly cancelled: string[] = [];
  // Stands in for a lot that went offline or stayed locked after the payment.
  refusal: Error | null = null;
  readonly #byIntent = new Map<string, FakeWebSession>();
  readonly #freeSpots: string[];
  readonly #journal: Journal;

  constructor(journal: Journal = [], freeSpots: readonly string[] = PARKING_DEMO_SPOTS) {
    this.#journal = journal;
    this.#freeSpots = [...freeSpots];
  }

  // Another driver takes the last spot while the visitor is in the wallet sheet.
  takeEverySpot(): void {
    this.#freeSpots.length = 0;
  }

  openOrReplay(draft: WebSessionDraft): Promise<WebSessionOpening | null> {
    this.#journal.push('open-web-session');
    if (this.refusal !== null) {
      return Promise.reject(this.refusal);
    }
    const existing = this.#byIntent.get(draft.paymentIntentId);
    if (existing !== undefined) {
      return existing.state === 'CREATED'
        ? Promise.resolve({ kind: 'replayed', session: { id: existing.id, spot: assignedSpot(existing.spot) } })
        : Promise.reject(new WebEntryRefusedError('PAYMENT_NOT_AUTHORIZED'));
    }
    const spot = this.#freeSpots.shift();
    if (spot === undefined) {
      return Promise.resolve(null);
    }
    const id = fakeSessionId(this.drafts.push(draft));
    this.#byIntent.set(draft.paymentIntentId, { id, spot, state: 'CREATED' });
    return Promise.resolve({ kind: 'opened', session: { id, spot: assignedSpot(spot) } });
  }

  cancel(sessionId: string): Promise<void> {
    this.#journal.push('cancel-web-session');
    this.cancelled.push(sessionId);
    for (const session of this.#byIntent.values()) {
      if (session.id === sessionId) {
        session.state = 'CANCELLED';
      }
    }
    return Promise.resolve();
  }
}

interface FakeWebEntriesOptions {
  readonly gates?: EntryGateRepository;
  readonly policy?: EntryPolicy;
  readonly clock?: Clock;
  readonly hasPayments?: boolean;
}

// The web entry's real admission over fakes, as configureServer hands it to the server.
export function fakeWebEntries({ gates = new FakeEntryGateRepository(), policy = STRICT_POLICY, clock = systemClock, hasPayments = true }: FakeWebEntriesOptions = {}) {
  const journal: Journal = [];
  const wallet = new FakeWalletPayments(journal);
  const holds = new FakePaymentAuthorizer(journal);
  const sessions = new FakeWebSessionRepository(journal);
  const gateCommander = new FakeGateCommander(journal);
  const admission = new WebEntryAdmission({ wallet, holds, sessions, gateCommander });
  const dependencies: WebEntryRouteDependencies = { gates: { gates, policy }, payments: hasPayments ? { wallet, admission } : null, clock, secureCookies: true };
  return { journal, wallet, holds, sessions, gateCommander, dependencies };
}
