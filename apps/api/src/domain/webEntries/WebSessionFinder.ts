import type { AssignedSpot, EntrySessionState } from '@palier/shared-types';
import type { PaidExit } from '../exits/ExitRepository.ts';
import type { PricingPolicy } from '../pricing/PricingPolicy.ts';

// A WEB session as its visitor's cookie finds it. spot is the one the visitor parked in once known, the assigned one before.
export interface WebSessionRecord {
  // For the server log only (decision 060): never sent to the page.
  readonly sessionId: string;
  readonly lotId: string;
  readonly lotName: string;
  readonly state: EntrySessionState;
  readonly spot: AssignedSpot;
  readonly enteredAt: Date;
  readonly pricing: PricingPolicy;
  // CLOSED_PAID only.
  readonly paidExit: PaidExit | null;
  readonly cardLast4: string | null;
}

export interface WebSessionFinder {
  // Null for an unknown hash and for a session entered before enteredSince.
  findByTokenHash(tokenHash: string, enteredSince: Date): Promise<WebSessionRecord | null>;
}
