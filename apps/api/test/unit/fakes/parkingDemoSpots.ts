import { parkingDemoSpots as seededSpots } from '../../../src/seed/fixtures/parkingDemo.ts';
import type { SpotFlags } from '../../../src/domain/spots/spotCategories.ts';
import type { SpotState } from '../../../src/domain/spots/spotStates.ts';

export interface StoredDemoSpot {
  state: SpotState;
  needsCheck: boolean;
  readonly isEv?: boolean;
  readonly isAccessible?: boolean;
  readonly isOversize?: boolean;
  readonly heldByAnotherSession?: boolean;
}

const NO_FLAGS: SpotFlags = { isEv: false, isAccessible: false, isOversize: false };

const SEEDED_FLAGS: ReadonlyMap<string, SpotFlags> = new Map(
  seededSpots.map(({ number, isEv = false, isAccessible = false, isOversize = false }) => [number, { isEv, isAccessible, isOversize }]),
);

// A flag the case sets on the spot wins over the seed's.
export function demoSpotFlagsOf(number: string, spot: StoredDemoSpot): SpotFlags {
  const seeded = SEEDED_FLAGS.get(number) ?? NO_FLAGS;
  return { isEv: spot.isEv ?? seeded.isEv, isAccessible: spot.isAccessible ?? seeded.isAccessible, isOversize: spot.isOversize ?? seeded.isOversize };
}

// Parking Démo, level P1, as the seed builds it, all free.
export function parkingDemoSpots(): Map<string, StoredDemoSpot> {
  return new Map(seededSpots.map(({ number }) => [number, { state: 'AVAILABLE', needsCheck: false }]));
}
