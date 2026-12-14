import type { GeoPosition } from '@palier/shared-types';
import { geoPositionsOf } from './geoPositionShape.ts';
import { ABSENT_SHAPE, drawnShape, REJECTED_SHAPE, type StoredShapeReading } from './StoredShapeReading.ts';

const SPOT_CORNER_COUNT = 4;

// spot.map_corners is untyped jsonb (decision 064): the read boundary turns it into four positions or says why not.
export function mapCornersOf(storedCorners: unknown): StoredShapeReading<readonly GeoPosition[]> {
  if (storedCorners === null || storedCorners === undefined) {
    return ABSENT_SHAPE;
  }
  const corners = geoPositionsOf(storedCorners);
  if (corners === null || corners.length !== SPOT_CORNER_COUNT) {
    return REJECTED_SHAPE;
  }
  return drawnShape(corners);
}
