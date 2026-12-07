import type { EntrySessionState, WebCheckout } from '@palier/shared-types';
import type { PaidExit } from '../../../src/domain/exits/ExitRepository.ts';
import type { EntryGateRepository } from '../../../src/domain/entries/EntryGateRepository.ts';
import type { EntryPolicy } from '../../../src/domain/payments/EntryPolicy.ts';
import { systemClock, type Clock } from '../../../src/domain/time/Clock.ts';
import { WebEntryAdmission } from '../../../src/domain/webEntries/WebEntryAdmission.ts';
import type { WebEntryRouteDependencies } from '../../../src/http/web/webEntryRoutes.ts';
import { FakeGateCommander, FakePaymentAuthorizer } from './entryFakes.ts';
import { FakeEntryGateRepository, STRICT_POLICY } from './entryGateFakes.ts';
import type { AuthorizedWalletHold, PreparedWalletHold, WalletHoldRequest, WalletPayments } from '../../../src/domain/webEntries/WalletPayments.ts';
import type { SessionLinkLanguage } from '../../../src/domain/webEntries/sessionLinkText.ts';
import type { VisitorContact } from '../../../src/domain/webEntries/VisitorContacts.ts';
import { visitorEmailsOf } from '../../../src/composeWebEntries.ts';
import { WebEntryRefusedError } from '../../../src/domain/webEntries/WebEntryRefusedError.ts';
import type { WebSessionFinder, WebSessionRecord } from '../../../src/domain/webEntries/WebSessionFinder.ts';
import type { WebSessionMessaging } from '../../../src/domain/webEntries/WebSessionMessaging.ts';
import type { WebWalletPasses } from '../../../src/domain/walletPasses/WebWalletPasses.ts';
import type { WebSessionDraft, WebSessionOpening, WebSessionRepository } from '../../../src/domain/webEntries/WebSessionRepository.ts';
import { fakeSessionId, type Journal } from './fakeParkingSessions.ts';
import { FakeWebExitClosings } from './fakeWebExits.ts';

const PARKING_DEMO_SPOTS = ['A-1', 'A-2', 'A-3'];

// The intent id the fake wallet prepares first; any other id is one Stripe never authorized for this entry.
export const VISITOR_INTENT = 'pi_visitor_1';
// The address the fake wallet says the visitor shared (#58).
export const VISITOR_EMAIL = 'visiteur@exemple.test';

export class FakeWalletPayments implements WalletPayments {
  readonly checkout: WebCheckout = { kind: 'stripe', publishableKey: 'pk_test_palier' };
  readonly prepared: WalletHoldRequest[] = [];
  readonly #authorized = new Map<string, WalletHoldRequest>();
  readonly #journal: Journal;
  readonly languages = new Map<string, SessionLinkLanguage>();
  // Set to stand in for a visitor who closed the wallet sheet: the intent exists, nothing is authorized.
  authorizes = true;
  // Null stands in for a visitor who shared no address; an error for Stripe failing to answer.
  sharedEmail: string | null = VISITOR_EMAIL;
  contactFailure: Error | null = null;

  constructor(journal: Journal = []) {
    this.#journal = journal;
  }

  prepare(request: WalletHoldRequest, language: SessionLinkLanguage): Promise<PreparedWalletHold> {
    this.#journal.push('prepare-hold');
    const paymentIntentId = `pi_visitor_${this.prepared.push(request)}`;
    this.languages.set(paymentIntentId, language);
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

  contactOf(paymentIntentId: string): Promise<VisitorContact | null> {
    if (this.contactFailure !== null) {
      return Promise.reject(this.contactFailure);
    }
    const language = this.languages.get(paymentIntentId);
    const contact = language === undefined || this.sharedEmail === null ? null : { email: this.sharedEmail, language };
    return Promise.resolve(contact);
  }
}

interface FakeWebSession {
  readonly id: string;
  readonly spot: string;
  readonly draft: WebSessionDraft;
  readonly enteredAt: Date;
  state: EntrySessionState;
  paidExit: PaidExit | null;
}

function assignedSpot(spot: string) {
  const [aisleCode = ''] = spot.split('-');
  return { number: spot, levelCode: 'P1', aisleCode };
}

export class FakeWebSessionRepository implements WebSessionRepository, WebSessionFinder {
  readonly drafts: WebSessionDraft[] = [];
  readonly cancelled: string[] = [];
  // Stands in for a lot that went offline or stayed locked after the payment.
  refusal: Error | null = null;
  readonly #byIntent = new Map<string, FakeWebSession>();
  readonly #freeSpots: string[];
  readonly #journal: Journal;
  readonly #clock: Clock;

  constructor(journal: Journal = [], clock: Clock = systemClock, freeSpots: readonly string[] = PARKING_DEMO_SPOTS) {
    this.#journal = journal;
    this.#clock = clock;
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
    this.#byIntent.set(draft.paymentIntentId, { id, spot, draft, enteredAt: this.#clock(), state: 'CREATED', paidExit: null });
    return Promise.resolve({ kind: 'opened', session: { id, spot: assignedSpot(spot) } });
  }

  cancel(sessionId: string): Promise<void> {
    this.#journal.push('cancel-web-session');
    this.cancelled.push(sessionId);
    this.#session(sessionId).state = 'CANCELLED';
    return Promise.resolve();
  }

  // The entry loop saw the car pass the barrier.
  confirmEntry(sessionId: string): void {
    this.#session(sessionId).state = 'ENTRY_CONFIRMED';
  }

  // The visitor left through the exit and Stripe captured the amount.
  closePaid(sessionId: string, paidExit: PaidExit): void {
    const session = this.#session(sessionId);
    session.state = 'CLOSED_PAID';
    session.paidExit = paidExit;
  }

  // The entry loop saw the car pass, or the exit left the capture to the retry, or an operator closed the session.
  moveTo(sessionId: string, state: EntrySessionState): void {
    this.#session(sessionId).state = state;
  }

  findByTokenHash(tokenHash: string, enteredSince: Date): Promise<WebSessionRecord | null> {
    const session = [...this.#byIntent.values()].find(({ draft, enteredAt }) => draft.webTokenHash === tokenHash && enteredAt >= enteredSince);
    return Promise.resolve(session === undefined ? null : recordOf(session));
  }

  findById(sessionId: string): Promise<WebSessionRecord | null> {
    const session = [...this.#byIntent.values()].find(({ id }) => id === sessionId);
    return Promise.resolve(session === undefined ? null : recordOf(session));
  }

  #session(sessionId: string): FakeWebSession {
    const session = [...this.#byIntent.values()].find(({ id }) => id === sessionId);
    if (session === undefined) {
      throw new Error(`No fake web session ${sessionId}.`);
    }
    return session;
  }
}

function recordOf({ id, spot, draft, enteredAt, state, paidExit }: FakeWebSession): WebSessionRecord {
  const { lotId, pricing, paymentIntentId, authorizedCents, cardLast4 } = draft;
  return { id, lotId, lotName: 'Parking Démo', state, spot: assignedSpot(spot), enteredAt, pricing, paymentIntentId, authorizedCents, paidExit, cardLast4 };
}

interface FakeWebEntriesOptions {
  readonly gates?: EntryGateRepository;
  readonly policy?: EntryPolicy;
  readonly clock?: Clock;
  readonly hasPayments?: boolean;
  readonly messaging?: WebSessionMessaging | null;
  readonly walletPasses?: WebWalletPasses | null;
}

// The web entry's real admission over fakes, as configureServer hands it to the server.
export function fakeWebEntries({ gates = new FakeEntryGateRepository(), policy = STRICT_POLICY, clock = systemClock, hasPayments = true, messaging = null, walletPasses = null }: FakeWebEntriesOptions = {}) {
  const journal: Journal = [];
  const wallet = new FakeWalletPayments(journal);
  const holds = new FakePaymentAuthorizer(journal);
  const sessions = new FakeWebSessionRepository(journal, clock);
  const gateCommander = new FakeGateCommander(journal);
  const admission = new WebEntryAdmission({ wallet, holds, sessions, gateCommander });
  const exitClosings = new FakeWebExitClosings(sessions);
  const exits = { exits: exitClosings, payments: holds };
  const payments = hasPayments ? { wallet, admission } : null;
  const visitorEmails = visitorEmailsOf(payments, messaging);
  const dependencies: WebEntryRouteDependencies = { gates: { gates, policy }, payments, exits, sessions, clock, secureCookies: true, messaging, walletPasses, visitorEmails };
  return { journal, wallet, holds, sessions, gateCommander, exitClosings, dependencies };
}
