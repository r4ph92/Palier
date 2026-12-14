import type { GeoPosition } from '@palier/shared-types';

const METERS_PER_DEGREE_LATITUDE = 111_320;

export interface PlanePoint {
  readonly x: number;
  readonly y: number;
}

export interface GeoProjection {
  readonly toPlane: (position: GeoPosition) => PlanePoint;
  readonly toGeo: (point: PlanePoint) => GeoPosition;
}

// A lot is a few hundred meters across, so a flat projection around one point is accurate to centimetres.
export function projectionAround(origin: GeoPosition): GeoProjection {
  const metersPerDegreeLongitude = METERS_PER_DEGREE_LATITUDE * Math.cos((origin.latitude * Math.PI) / 180);
  return {
    toPlane: ({ latitude, longitude }) => ({
      x: (longitude - origin.longitude) * metersPerDegreeLongitude,
      y: (latitude - origin.latitude) * METERS_PER_DEGREE_LATITUDE,
    }),
    toGeo: ({ x, y }) => ({
      latitude: origin.latitude + y / METERS_PER_DEGREE_LATITUDE,
      longitude: origin.longitude + x / metersPerDegreeLongitude,
    }),
  };
}

export function distanceBetween(from: PlanePoint, to: PlanePoint): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

export function midpointOf(from: PlanePoint, to: PlanePoint): PlanePoint {
  return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
}
