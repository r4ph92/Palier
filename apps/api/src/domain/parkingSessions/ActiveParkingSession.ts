import type { ActiveEntrySessionState, AssignedSpot, ParkedQuestion } from '@palier/shared-types';
import type { StoredLevelAisle } from '../lots/levelPlanOf.ts';
import type { StoredLevelMap } from '../lots/lotMapOf.ts';
import type { PricingPolicy } from '../pricing/PricingPolicy.ts';

export interface ActiveParkingSession {
  readonly id: string;
  readonly state: ActiveEntrySessionState;
  readonly lotName: string;
  readonly spot: AssignedSpot;
  // The entry scan, not the loop confirmation: billing and the shown entry time both start there.
  readonly enteredAt: Date;
  readonly pricing: PricingPolicy;
  readonly beaconMajor: number | null;
  // This session and another one of its lot both reported the exit beacon within the window (decision 029).
  readonly exitBeaconFallback: boolean;
  // The code of the live aisle the entry gate opens onto, where the guide starts until a beacon is heard.
  readonly entryAisleCode: string | null;
  // Every aisle of the spot's level the driver can drive in, ordered by code; the level plan is drawn from them.
  readonly levelAisles: readonly StoredLevelAisle[];
  // The spot's level on the earth when it is an outdoor level guided by GPS (decision 064).
  readonly levelMap: StoredLevelMap;
  readonly question: ParkedQuestion | null;
}

export interface CurrentParkingSessionQuery {
  // At most one, guaranteed by the per-driver partial unique index; null when the driver has none.
  findCurrentParkingSessionForUser(userId: string): Promise<ActiveParkingSession | null>;
}
