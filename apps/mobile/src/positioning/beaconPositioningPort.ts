import { requireOptionalNativeModule } from 'expo';
import type { RangedBeacon } from './nearestAisle';

// One ranging callback of the native module; `at` is the device clock, in milliseconds since the epoch.
export interface BeaconRanging {
  readonly at: number;
  readonly beacons: readonly RangedBeacon[];
}

export interface RangingSubscription {
  remove(): void;
}

// The Swift module in modules/palier-positioning (#19): it ranges one lot and reports every beacon it hears.
export interface BeaconPositioningPort {
  startRanging(uuid: string, major: number): Promise<void>;
  stopRanging(): Promise<void>;
  addListener(event: 'onRanging', listener: (ranging: BeaconRanging) => void): RangingSubscription;
}

// Null in Expo Go, in a build made before the module existed, and in tests.
export function loadBeaconPositioningPort(): BeaconPositioningPort | null {
  return requireOptionalNativeModule<BeaconPositioningPort>('PalierPositioning');
}
