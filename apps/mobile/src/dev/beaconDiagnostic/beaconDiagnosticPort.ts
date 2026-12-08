import { requireOptionalNativeModule } from 'expo';
import type { RangedBeacon } from '../../positioning/nearestAisle';

// One ranging callback of the native module; `at` is the device clock, in milliseconds since the epoch.
export interface RangingEvent {
  readonly at: number;
  readonly beacons: readonly RangedBeacon[];
}

// Authorization, region and app-state changes, already worded in French by the native module.
export interface StatusEvent {
  readonly at: number;
  readonly text: string;
}

export interface Subscription {
  remove(): void;
}

// The Swift module in modules/palier-beacon-diagnostic (#14 spike). Not the bridge contract of docs/pont-natif.md.
export interface BeaconDiagnosticPort {
  start(uuid: string, major: number): Promise<void>;
  stop(): Promise<void>;
  // Stops ranging and background location updates; region monitoring goes on, as after the presumption.
  stopKeepAlive(): Promise<void>;
  // Status lines the module also wrote to a file, cleared by start: they survive iOS terminating the app.
  readJournal(): Promise<readonly StatusEvent[]>;
  addListener(event: 'onRanging', listener: (event: RangingEvent) => void): Subscription;
  addListener(event: 'onStatus', listener: (event: StatusEvent) => void): Subscription;
}

// Null in Expo Go, in the simulator build without the module, and in tests.
export function loadBeaconDiagnosticPort(): BeaconDiagnosticPort | null {
  return requireOptionalNativeModule<BeaconDiagnosticPort>('PalierBeaconDiagnostic');
}
