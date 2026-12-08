import type { AisleRectangle, PlanAisle } from '@palier/shared-types';
import { boundsOf } from '@palier/shared-types/aisleRectangle';

type Percent = `${number}%`;

export interface AisleFrame {
  readonly aisle: PlanAisle;
  readonly left: Percent;
  readonly top: Percent;
  readonly width: Percent;
  readonly height: Percent;
}

export interface PlanGeometry {
  // Width over height of the drawn area, so the drawing keeps the level's proportions at any screen width.
  readonly aspectRatio: number;
  readonly frames: readonly AisleFrame[];
}

// The drawing frames the drawn aisles only: positions are percentages of their bounding box, so no layout pass is needed.
export function planGeometryOf(aisles: readonly PlanAisle[]): PlanGeometry | null {
  const drawn = aisles.filter((aisle): aisle is PlanAisle & { rectangle: AisleRectangle } => aisle.rectangle !== null);
  if (drawn.length === 0) {
    return null;
  }
  const bounds = boundsOf(drawn.map(({ rectangle }) => rectangle));
  return { aspectRatio: bounds.width / bounds.height, frames: drawn.map((aisle) => frameOf(aisle, aisle.rectangle, bounds)) };
}

function frameOf(aisle: PlanAisle, rectangle: AisleRectangle, bounds: AisleRectangle): AisleFrame {
  return {
    aisle,
    left: percentOf(rectangle.x - bounds.x, bounds.width),
    top: percentOf(rectangle.y - bounds.y, bounds.height),
    width: percentOf(rectangle.width, bounds.width),
    height: percentOf(rectangle.height, bounds.height),
  };
}

function percentOf(part: number, whole: number): Percent {
  return `${(part / whole) * 100}%`;
}

export interface PlanArrow {
  // The arrow is a horizontal bar centred on the midpoint, rotated by angle around its own centre.
  readonly left: Percent;
  readonly top: Percent;
  readonly width: Percent;
  readonly angle: `${number}deg`;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

// A straight line from the centre of one drawn aisle to the centre of another: a direction, not a route along the aisles.
// The drawing keeps the level's proportions, so one unit of the level is the same length across and down: lengths are shares of its width.
export function planArrowOf(aisles: readonly PlanAisle[], fromCode: string, toCode: string): PlanArrow | null {
  const from = aisles.find(({ code }) => code === fromCode)?.rectangle ?? null;
  const to = aisles.find(({ code }) => code === toCode)?.rectangle ?? null;
  if (from === null || to === null || fromCode === toCode) {
    return null;
  }
  const bounds = boundsOf(aisles.flatMap(({ rectangle }) => (rectangle === null ? [] : [rectangle])));
  const start = centreOf(from);
  const end = centreOf(to);
  const length = Math.hypot(end.x - start.x, end.y - start.y) / bounds.width;
  const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  return {
    left: percentOf(middle.x - bounds.x - (length * bounds.width) / 2, bounds.width),
    top: percentOf(middle.y - bounds.y, bounds.height),
    width: `${length * 100}%`,
    angle: `${(Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI}deg`,
  };
}

function centreOf(rectangle: AisleRectangle): Point {
  return { x: rectangle.x + rectangle.width / 2, y: rectangle.y + rectangle.height / 2 };
}
