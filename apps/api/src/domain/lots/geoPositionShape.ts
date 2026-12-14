import type { GeoPosition } from '@palier/shared-types';
import { isOnEarth } from '@palier/shared-types/lots';
import { isStoredObject } from './StoredShapeReading.ts';

// Only latitude and longitude are kept, so a stored extra key never reaches the driver's app.
export function geoPositionOf(candidate: unknown): GeoPosition | null {
  if (!isStoredObject(candidate)) {
    return null;
  }
  const { latitude, longitude } = candidate;
  if (!isFiniteNumber(latitude) || !isFiniteNumber(longitude)) {
    return null;
  }
  const position = { latitude, longitude };
  return isOnEarth(position) ? position : null;
}

// Every candidate is a position on the earth, or the list is unusable.
export function geoPositionsOf(candidates: unknown): readonly GeoPosition[] | null {
  if (!Array.isArray(candidates)) {
    return null;
  }
  const positions = candidates.map(geoPositionOf);
  return positions.every((position) => position !== null) ? (positions as GeoPosition[]) : null;
}

function isFiniteNumber(candidate: unknown): candidate is number {
  return typeof candidate === 'number' && Number.isFinite(candidate);
}
