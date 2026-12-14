import type { DriveSegment, GeoPosition, LotMap, MapSpot } from '@palier/shared-types';
import { edgesOf, itemAt, nearestLanePosition, shortestPath, type LanePosition } from './driveGraph';
import { distanceBetween, midpointOf, projectionAround, type GeoProjection, type PlanePoint } from './geoProjection';

// Past this distance from every lane the phone is on the street, or its fix is poor: the route starts at the entrance.
const OFF_LOT_METERS = 40;
const SAME_POINT_METERS = 0.01;

export interface DriveRoute {
  readonly path: readonly GeoPosition[];
  readonly meters: number;
  readonly startsAtEntrance: boolean;
  // Set when the phone has a position away from the lot: how far it is from the nearest lane.
  readonly offLotMeters: number | null;
}

interface PlaneLanes {
  readonly points: readonly PlanePoint[];
  readonly segments: readonly DriveSegment[];
}

export function spotOnMap(map: LotMap, spotNumber: string): MapSpot | null {
  return map.spots.find(({ number }) => number === spotNumber) ?? null;
}

export function driveRouteTo(map: LotMap, spot: MapSpot, driver: GeoPosition | null): DriveRoute | null {
  const projection = projectionAround(itemAt(map.lanes.points, map.lanes.entrancePoint));
  const lanes: PlaneLanes = { points: map.lanes.points.map(projection.toPlane), segments: map.lanes.segments };
  const [front, back] = spotEdges(spot, projection);
  const driverOnLane = driver === null ? null : nearestLanePosition(projection.toPlane(driver), lanes.points, lanes.segments);
  const startsAtEntrance = driverOnLane === null || driverOnLane.offLaneMeters > OFF_LOT_METERS;
  const source = startsAtEntrance ? entranceOf(lanes, map.lanes.entrancePoint) : driverOnLane;
  const lanePath = lanePathBetween(lanes, source, nearestLanePosition(front, lanes.points, lanes.segments));
  if (lanePath === null) {
    return null;
  }
  const drivenFrom = startsAtEntrance || driver === null ? [] : [projection.toPlane(driver)];
  const planePath = withoutRepeats([...drivenFrom, ...lanePath, front, midpointOf(front, back)]);
  const offLotMeters = startsAtEntrance && driverOnLane !== null ? driverOnLane.offLaneMeters : null;
  return { path: planePath.map(projection.toGeo), meters: lengthOf(planePath), startsAtEntrance, offLotMeters };
}

// The front is the side a car drives in from: corners 0 and 1; the back is corners 2 and 3.
function spotEdges(spot: MapSpot, projection: GeoProjection): [PlanePoint, PlanePoint] {
  const corners = spot.corners.map(projection.toPlane);
  return [midpointOf(itemAt(corners, 0), itemAt(corners, 1)), midpointOf(itemAt(corners, 2), itemAt(corners, 3))];
}

function entranceOf(lanes: PlaneLanes, entrancePoint: number): LanePosition {
  const segment = lanes.segments.find((candidate) => candidate.includes(entrancePoint)) ?? itemAt(lanes.segments, 0);
  return { point: itemAt(lanes.points, entrancePoint), segment, offLaneMeters: 0 };
}

// The source and target sit inside segments, so both join the graph as extra points tied to their segment's ends.
function lanePathBetween(lanes: PlaneLanes, source: LanePosition, target: LanePosition): PlanePoint[] | null {
  const sourceIndex = lanes.points.length;
  const targetIndex = sourceIndex + 1;
  const points = [...lanes.points, source.point, target.point];
  const segments: DriveSegment[] = [
    ...lanes.segments,
    ...tiesTo(sourceIndex, source.segment),
    ...tiesTo(targetIndex, target.segment),
    ...(sameSegment(source.segment, target.segment) ? [[sourceIndex, targetIndex] as const] : []),
  ];
  const indexes = shortestPath(edgesOf(points, segments), sourceIndex, targetIndex);
  return indexes === null ? null : indexes.map((index) => itemAt(points, index));
}

function tiesTo(index: number, segment: DriveSegment): DriveSegment[] {
  return [
    [index, segment[0]],
    [index, segment[1]],
  ];
}

function sameSegment(first: DriveSegment, second: DriveSegment): boolean {
  return first[0] === second[0] && first[1] === second[1];
}

// The source or target often sits on a lane point, which would draw a zero-length step.
function withoutRepeats(path: readonly PlanePoint[]): PlanePoint[] {
  return path.filter((point, index) => index === 0 || distanceBetween(itemAt(path, index - 1), point) > SAME_POINT_METERS);
}

function lengthOf(path: readonly PlanePoint[]): number {
  return path.slice(1).reduce((total, point, index) => total + distanceBetween(itemAt(path, index), point), 0);
}
