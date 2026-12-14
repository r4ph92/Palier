import type { DriveNetwork, DriveSegment, GeoPosition, LotMap, MapSpot } from '@palier/shared-types';
import { asRecord } from './asRecord';

const CORNER_COUNT = 4;

// A map the app cannot draw reads as no map: the driver still gets the aisle sentence.
export function parseLotMap(candidate: unknown): LotMap | null {
  const { spots, lanes } = asRecord(candidate);
  if (!Array.isArray(spots) || !isDriveNetwork(lanes)) {
    return null;
  }
  const mapSpots = spots.filter(isMapSpot);
  return mapSpots.length === 0 ? null : { spots: mapSpots, lanes };
}

function isMapSpot(candidate: unknown): candidate is MapSpot {
  const { number, aisleCode, corners, isFree } = asRecord(candidate);
  return (
    typeof number === 'string' &&
    typeof aisleCode === 'string' &&
    typeof isFree === 'boolean' &&
    Array.isArray(corners) &&
    corners.length === CORNER_COUNT &&
    corners.every(isGeoPosition)
  );
}

function isDriveNetwork(candidate: unknown): candidate is DriveNetwork {
  const { points, segments, entrancePoint } = asRecord(candidate);
  if (!Array.isArray(points) || !points.every(isGeoPosition) || !Array.isArray(segments)) {
    return false;
  }
  const isPointIndex = (index: unknown): index is number => Number.isInteger(index) && (index as number) >= 0 && (index as number) < points.length;
  return segments.length > 0 && segments.every((segment) => isSegment(segment, isPointIndex)) && isPointIndex(entrancePoint);
}

function isSegment(candidate: unknown, isPointIndex: (index: unknown) => index is number): candidate is DriveSegment {
  return Array.isArray(candidate) && candidate.length === 2 && candidate.every(isPointIndex) && candidate[0] !== candidate[1];
}

function isGeoPosition(candidate: unknown): candidate is GeoPosition {
  const { latitude, longitude } = asRecord(candidate);
  return isWithin(latitude, 90) && isWithin(longitude, 180);
}

function isWithin(value: unknown, limit: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;
}
