import type { AssignedSpot, EntrySessionState } from '@palier/shared-types';
import type { PaidExit } from '../exits/ExitRepository.ts';
import type { PricingPolicy } from '../pricing/PricingPolicy.ts';

// A WEB session as its visitor's cookie finds it. spot is the one the visitor parked in once known, the assigned one before.
export interface WebSessionRecord {
  // Internal: the exit closes the session by it (#57), the page never sees it.
  readonly id: string;
  readonly lotId: string;
  readonly lotName: string;
  readonly state: EntrySessionState;
  readonly spot: AssignedSpot;
  readonly enteredAt: Date;
  readonly pricing: PricingPolicy;
  readonly paymentIntentId: string | null;
  readonly authorizedCents: number;
  // CLOSED_PAID only.
  readonly paidExit: PaidExit | null;
  readonly cardLast4: string | null;
}

export interface WebSessionFinder {
  // Null for an unknown hash and for a session entered before enteredSince.
  findByTokenHash(tokenHash: string, enteredSince: Date): Promise<WebSessionRecord | null>;
  // #58: the capture retry's receipt. Null for an app session.
  findById(sessionId: string): Promise<WebSessionRecord | null>;
}
