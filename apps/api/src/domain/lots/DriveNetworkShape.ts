import type { DriveNetwork, DriveSegment } from '@palier/shared-types';
import { geoPositionsOf } from './geoPositionShape.ts';
import { ABSENT_SHAPE, drawnShape, isStoredObject, REJECTED_SHAPE, type StoredShapeReading } from './StoredShapeReading.ts';

// level.drive_network is untyped jsonb (decision 064): the read boundary turns it into lanes the app can route on, or says why not.
export function driveNetworkOf(storedNetwork: unknown): StoredShapeReading<DriveNetwork> {
  if (storedNetwork === null || storedNetwork === undefined) {
    return ABSENT_SHAPE;
  }
  if (!isStoredObject(storedNetwork)) {
    return REJECTED_SHAPE;
  }
  const points = geoPositionsOf(storedNetwork.points);
  if (points === null) {
    return REJECTED_SHAPE;
  }
  const segments = segmentsOf(storedNetwork.segments, points.length);
  const { entrancePoint } = storedNetwork;
  if (segments === null || !isPointIndex(entrancePoint, points.length)) {
    return REJECTED_SHAPE;
  }
  return drawnShape({ points, segments, entrancePoint });
}

// At least one segment: a network without one has no lane to drive.
function segmentsOf(candidates: unknown, pointCount: number): readonly DriveSegment[] | null {
  if (!Array.isArray(candidates) || candidates.length === 0) {
    return null;
  }
  const segments = candidates.map((candidate: unknown) => segmentOf(candidate, pointCount));
  return segments.every((segment) => segment !== null) ? (segments as DriveSegment[]) : null;
}

function segmentOf(candidate: unknown, pointCount: number): DriveSegment | null {
  if (!Array.isArray(candidate) || candidate.length !== 2) {
    return null;
  }
  const [start, end]: unknown[] = candidate;
  if (!isPointIndex(start, pointCount) || !isPointIndex(end, pointCount) || start === end) {
    return null;
  }
  return [start, end];
}

function isPointIndex(candidate: unknown, pointCount: number): candidate is number {
  return typeof candidate === 'number' && Number.isInteger(candidate) && candidate >= 0 && candidate < pointCount;
}
