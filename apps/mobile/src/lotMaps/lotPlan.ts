import type { GeoPosition, LotMap, MapSpot } from '@palier/shared-types';
import { itemAt } from './driveGraph';
import { projectionAround, type PlanePoint } from './geoProjection';

const MARGIN_METERS = 4;

export interface PlanRectangle {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface PlanSpot {
  readonly number: string;
  readonly isFree: boolean;
  readonly rectangle: PlanRectangle;
}

export interface PlanLine {
  readonly from: PlanePoint;
  readonly to: PlanePoint;
}

// A flat drawing of the lot in metres, top left at (0, 0), turned so its rows run up the screen.
export interface LotPlan {
  readonly width: number;
  readonly height: number;
  readonly spots: readonly PlanSpot[];
  readonly lanes: readonly PlanLine[];
  readonly entrance: PlanePoint;
  readonly toPlan: (position: GeoPosition) => PlanePoint;
}

export function planOf(map: LotMap): LotPlan {
  const turned = turnedFrame(map);
  const lanePoints = map.lanes.points.map(turned);
  const corners = map.spots.flatMap(({ corners: spotCorners }) => spotCorners.map(turned));
  const bounds = boundsOf([...lanePoints, ...corners]);
  const toPlan = (position: GeoPosition) => shifted(turned(position), bounds);
  return {
    width: bounds.right - bounds.left,
    height: bounds.bottom - bounds.top,
    spots: map.spots.map((spot) => planSpotOf(spot, toPlan)),
    lanes: map.lanes.segments.map(([from, to]) => ({ from: toPlan(itemAt(map.lanes.points, from)), to: toPlan(itemAt(map.lanes.points, to)) })),
    entrance: toPlan(itemAt(map.lanes.points, map.lanes.entrancePoint)),
    toPlan,
  };
}

export function isOnPlan(plan: LotPlan, point: PlanePoint): boolean {
  return point.x >= 0 && point.y >= 0 && point.x <= plan.width && point.y <= plan.height;
}

// A spot's front edge runs along its row: turning that edge upright stands every row up the screen.
function turnedFrame(map: LotMap): (position: GeoPosition) => PlanePoint {
  const projection = projectionAround(itemAt(map.lanes.points, map.lanes.entrancePoint));
  const along = rowDirection(map.spots, projection.toPlane);
  return (position) => {
    const point = projection.toPlane(position);
    return { x: point.x * along.y - point.y * along.x, y: -(point.x * along.x + point.y * along.y) };
  };
}

function rowDirection(spots: readonly MapSpot[], toPlane: (position: GeoPosition) => PlanePoint): PlanePoint {
  const first = spots[0];
  if (first === undefined) {
    return { x: 0, y: 1 };
  }
  const start = toPlane(itemAt(first.corners, 0));
  const end = toPlane(itemAt(first.corners, 1));
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const direction = { x: (end.x - start.x) / length, y: (end.y - start.y) / length };
  return direction.y < 0 ? { x: -direction.x, y: -direction.y } : direction;
}

interface Bounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

function boundsOf(points: readonly PlanePoint[]): Bounds {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return {
    left: Math.min(...xs) - MARGIN_METERS,
    top: Math.min(...ys) - MARGIN_METERS,
    right: Math.max(...xs) + MARGIN_METERS,
    bottom: Math.max(...ys) + MARGIN_METERS,
  };
}

function shifted(point: PlanePoint, bounds: Bounds): PlanePoint {
  return { x: point.x - bounds.left, y: point.y - bounds.top };
}

function planSpotOf(spot: MapSpot, toPlan: (position: GeoPosition) => PlanePoint): PlanSpot {
  const corners = spot.corners.map(toPlan);
  const left = Math.min(...corners.map(({ x }) => x));
  const top = Math.min(...corners.map(({ y }) => y));
  const width = Math.max(...corners.map(({ x }) => x)) - left;
  const height = Math.max(...corners.map(({ y }) => y)) - top;
  return { number: spot.number, isFree: spot.isFree, rectangle: { left, top, width, height } };
}
