import type { GeoPosition } from './lots.ts';

// Decision 064: an outdoor level drawn on the earth, so the phone's GPS places the driver on it without beacons.
export interface LotMap {
  readonly spots: readonly MapSpot[];
  readonly lanes: DriveNetwork;
}

export interface MapSpot {
  readonly number: string;
  readonly aisleCode: string;
  // The first two corners are the side a car drives in from.
  readonly corners: readonly GeoPosition[];
  readonly isFree: boolean;
}

export interface DriveNetwork {
  readonly points: readonly GeoPosition[];
  readonly segments: readonly DriveSegment[];
  // The route starts here until the phone has a position.
  readonly entrancePoint: number;
}

export type DriveSegment = readonly [number, number];
