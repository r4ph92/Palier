import type { OpenedSession } from '../entries/ParkingSessionRepository.ts';
import type { PricingPolicy } from '../pricing/PricingPolicy.ts';

// A session without an account: no driver, vehicle or plate; the hold is known before the spot, so the insert carries it.
export interface WebSessionDraft {
  readonly lotId: string;
  readonly entryGateId: string;
  readonly authorizedCents: number;
  readonly pricing: PricingPolicy;
  readonly paymentIntentId: string;
  readonly customerId: string;
  readonly cardLast4: string | null;
  readonly webTokenHash: string;
}

// opened: a new session on a free spot; replayed: the page sent the same payment again, and gets its session back.
export interface WebSessionOpening {
  readonly kind: 'opened' | 'replayed';
  readonly session: OpenedSession;
}

export interface WebSessionRepository {
  // Null when no spot is free. A payment whose session already ended refuses PAYMENT_NOT_AUTHORIZED: it never opens a second one.
  openOrReplay(draft: WebSessionDraft): Promise<WebSessionOpening | null>;
  // Cancels a CREATED session and frees its spot, marking its hold for release by the cancellation job.
  cancel(sessionId: string): Promise<void>;
}
