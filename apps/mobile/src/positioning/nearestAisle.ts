export type BeaconProximity = 'immediate' | 'near' | 'far' | 'unknown';

// One beacon as CoreLocation ranges it; accuracy is its estimated distance in metres, negative when unknown.
export interface RangedBeacon {
  readonly major: number;
  readonly minor: number;
  readonly proximity: BeaconProximity;
  readonly accuracy: number;
  readonly rssi: number;
}

// The minor of the closest beacon of the lot, or null when none of its beacons has a usable distance.
export function nearestAisle(beacons: readonly RangedBeacon[], major: number): number | null {
  let nearest: RangedBeacon | null = null;
  for (const beacon of beacons) {
    if (beacon.major !== major || beacon.proximity === 'unknown' || beacon.accuracy < 0) {
      continue;
    }
    if (nearest === null || beacon.accuracy < nearest.accuracy) {
      nearest = beacon;
    }
  }
  return nearest === null ? null : nearest.minor;
}
