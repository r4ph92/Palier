import type { DriveSegment } from '@palier/shared-types';
import { distanceBetween, type PlanePoint } from './geoProjection';

export interface LanePosition {
  readonly point: PlanePoint;
  readonly segment: DriveSegment;
  readonly offLaneMeters: number;
}

interface Edge {
  readonly from: number;
  readonly to: number;
  readonly meters: number;
}

// parseLotMap has checked every index, so a missing item is a programming error.
export function itemAt<Item>(items: readonly Item[], index: number): Item {
  const item = items[index];
  if (item === undefined) {
    throw new RangeError(`no item at index ${index}`);
  }
  return item;
}

// The closest point on any lane, so a driver between two lanes or a spot beside one joins the route there.
export function nearestLanePosition(target: PlanePoint, points: readonly PlanePoint[], segments: readonly DriveSegment[]): LanePosition {
  const candidates = segments.map((segment) => {
    const point = closestPointOnSegment(target, itemAt(points, segment[0]), itemAt(points, segment[1]));
    return { point, segment, offLaneMeters: distanceBetween(target, point) };
  });
  return candidates.reduce((best, candidate) => (candidate.offLaneMeters < best.offLaneMeters ? candidate : best));
}

function closestPointOnSegment(target: PlanePoint, start: PlanePoint, end: PlanePoint): PlanePoint {
  const lengthSquared = (end.x - start.x) ** 2 + (end.y - start.y) ** 2;
  if (lengthSquared === 0) {
    return start;
  }
  const share = ((target.x - start.x) * (end.x - start.x) + (target.y - start.y) * (end.y - start.y)) / lengthSquared;
  const clamped = Math.min(1, Math.max(0, share));
  return { x: start.x + clamped * (end.x - start.x), y: start.y + clamped * (end.y - start.y) };
}

export function edgesOf(points: readonly PlanePoint[], segments: readonly DriveSegment[]): Edge[] {
  return segments.flatMap(([first, second]) => {
    const meters = distanceBetween(itemAt(points, first), itemAt(points, second));
    return [
      { from: first, to: second, meters },
      { from: second, to: first, meters },
    ];
  });
}

// Dijkstra over a few dozen points: the plain quadratic form is fast enough and easy to read.
export function shortestPath(edges: readonly Edge[], start: number, goal: number): number[] | null {
  const distances = new Map<number, number>([[start, 0]]);
  const previous = new Map<number, number>();
  const visited = new Set<number>();
  for (let current: number | undefined = start; current !== undefined; current = closestUnvisited(distances, visited)) {
    visited.add(current);
    const reached = distances.get(current) ?? Infinity;
    const from = current;
    edges.filter((edge) => edge.from === from).forEach(({ to, meters }) => {
      if (reached + meters < (distances.get(to) ?? Infinity)) {
        distances.set(to, reached + meters);
        previous.set(to, from);
      }
    });
  }
  return distances.has(goal) ? pathBack(previous, goal) : null;
}

function closestUnvisited(distances: ReadonlyMap<number, number>, visited: ReadonlySet<number>): number | undefined {
  const open = [...distances].filter(([point]) => !visited.has(point));
  return open.sort(([, first], [, second]) => first - second)[0]?.[0];
}

function pathBack(previous: ReadonlyMap<number, number>, goal: number): number[] {
  const path = [goal];
  for (let step = previous.get(goal); step !== undefined; step = previous.get(step)) {
    path.unshift(step);
  }
  return path;
}
