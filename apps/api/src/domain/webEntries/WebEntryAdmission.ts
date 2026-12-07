import { randomBytes } from 'node:crypto';
import type { AssignedSpot } from '@palier/shared-types';
import type { EntryLog } from '../entries/EntryLog.ts';
import type { GateCommander } from '../entries/GateCommander.ts';
import type { PaymentAuthorizer } from '../entries/PaymentAuthorizer.ts';
import { hashSessionToken } from '../sessions/sessionTokens.ts';
import type { WebEligibleEntry } from './checkWebEntry.ts';
import type { AuthorizedWalletHold, WalletPayments } from './WalletPayments.ts';
import { WebEntryRefusedError } from './WebEntryRefusedError.ts';
import type { WebSessionDraft, WebSessionOpening, WebSessionRepository } from './WebSessionRepository.ts';

const WEB_TOKEN_BYTES = 32;

export interface WebEntryAdmissionDependencies {
  readonly wallet: WalletPayments;
  // The app's authorizer releases any hold by its intent id, the visitor's included.
  readonly holds: Pick<PaymentAuthorizer, 'cancel'>;
  readonly sessions: WebSessionRepository;
  readonly gateCommander: GateCommander;
}

export interface WebEntryPayment {
  readonly entry: WebEligibleEntry;
  readonly paymentIntentId: string;
}

// webToken: the session's proof for the visitor's cookie (Q45), only on the first answer; a replay already set it.
export interface WebAdmittedEntry {
  readonly kind: WebSessionOpening['kind'];
  readonly sessionId: string;
  readonly spot: AssignedSpot;
  readonly webToken: string | null;
}

// Card hold first, then spot, then barrier: the visitor pays in the browser before the API can assign anything (Q44).
// A step that fails undoes the hold before the error leaves, so a refused visitor is never left with money held.
export class WebEntryAdmission {
  readonly #dependencies: WebEntryAdmissionDependencies;

  constructor(dependencies: WebEntryAdmissionDependencies) {
    this.#dependencies = dependencies;
  }

  async admit(payment: WebEntryPayment, log: EntryLog): Promise<WebAdmittedEntry> {
    const hold = await this.#authorizedHold(payment);
    const webToken = randomBytes(WEB_TOKEN_BYTES).toString('base64url');
    const opening = await this.#openSession(draftOf(payment, hold, webToken), log);
    if (opening === null) {
      throw await this.#refuseFullLot(payment.paymentIntentId, log);
    }
    if (opening.kind === 'replayed') {
      return { kind: 'replayed', sessionId: opening.session.id, spot: opening.session.spot, webToken: null };
    }
    await this.#openBarrier(payment, opening.session.id, log);
    return { kind: 'opened', sessionId: opening.session.id, spot: opening.session.spot, webToken };
  }

  async #authorizedHold({ entry, paymentIntentId }: WebEntryPayment): Promise<AuthorizedWalletHold> {
    const hold = await this.#dependencies.wallet.findAuthorized(paymentIntentId, entry.hold);
    if (hold === null) {
      throw new WebEntryRefusedError('PAYMENT_NOT_AUTHORIZED');
    }
    return hold;
  }

  // A busy or offline lot refuses after the payment: the hold is released before the refusal leaves.
  async #openSession(draft: WebSessionDraft, log: EntryLog): Promise<WebSessionOpening | null> {
    try {
      return await this.#dependencies.sessions.openOrReplay(draft);
    } catch (error) {
      log.warn({ err: error, paymentIntentId: draft.paymentIntentId }, 'web entry refused after its payment');
      await this.#dependencies.holds.cancel(draft.paymentIntentId);
      throw error;
    }
  }

  // The last spot went to someone else between the payment and the assignment: nothing may stay held for an entry that never happens.
  async #refuseFullLot(paymentIntentId: string, log: EntryLog): Promise<WebEntryRefusedError> {
    const release = await this.#dependencies.holds.cancel(paymentIntentId);
    if (release === 'failed') {
      log.error({ paymentIntentId }, 'web entry refused full: its hold was not cancelled');
    }
    return new WebEntryRefusedError('LOT_FULL', { holdReleased: release !== 'failed' });
  }

  // The session carries its hold, so cancelling it marks the hold for the job; the hold is also released at once.
  async #openBarrier({ entry, paymentIntentId }: WebEntryPayment, sessionId: string, log: EntryLog): Promise<void> {
    try {
      await this.#dependencies.gateCommander.open({ gateId: entry.gate.id, lotId: entry.gate.lotId, sessionId });
    } catch (error) {
      log.error({ err: error, sessionId, paymentIntentId }, 'web entry barrier was not opened');
      await this.#cancelSession(sessionId, log);
      await this.#dependencies.holds.cancel(paymentIntentId);
      throw error;
    }
  }

  async #cancelSession(sessionId: string, log: EntryLog): Promise<void> {
    try {
      await this.#dependencies.sessions.cancel(sessionId);
    } catch (error) {
      log.error({ err: error, sessionId }, 'could not free the web entry spot');
    }
  }
}

function draftOf({ entry, paymentIntentId }: WebEntryPayment, hold: AuthorizedWalletHold, webToken: string): WebSessionDraft {
  return {
    lotId: entry.gate.lotId,
    entryGateId: entry.gate.id,
    authorizedCents: entry.hold.amountCents,
    pricing: entry.pricing,
    paymentIntentId,
    customerId: hold.customerId,
    cardLast4: hold.cardLast4,
    webTokenHash: hashSessionToken(webToken),
  };
}
