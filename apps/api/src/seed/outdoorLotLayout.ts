import type { DriveNetwork, DriveSegment, GeoPosition } from '@palier/shared-types';
import { geoPositionOf, metresBetween, type FramePoint, type LotFrame } from './lotFrame.ts';

// One row of stalls side by side, run from its north end southward.
export interface StallRow {
  readonly laneCode: string;
  // The across coordinate of the stalls' open end, on the lane, and of their back.
  readonly drivingAcross: number;
  readonly backAcross: number;
  // The along coordinate of the first stall's north edge.
  readonly topAlong: number;
  readonly slotCount: number;
  // 1-based from the north: slots with no stall, such as a tree island.
  readonly skippedSlots?: readonly number[];
}

export interface OutdoorLotLayout {
  readonly frame: LotFrame;
  // Each stall's width, measured along the row.
  readonly stallWidth: number;
  readonly rows: readonly StallRow[];
  readonly lanePoints: readonly FramePoint[];
  readonly laneSegments: readonly DriveSegment[];
  readonly entrancePoint: number;
  readonly exitPoint: number;
}

export interface LaidOutSpot {
  readonly number: string;
  readonly aisleCode: string;
  // Driving side first (north then south), then the back (south then north).
  readonly corners: readonly GeoPosition[];
  readonly distanceToExit: number;
}

export interface LaidOutLot {
  readonly spots: readonly LaidOutSpot[];
  readonly lanes: DriveNetwork;
}

interface PlacedStall {
  readonly row: StallRow;
  readonly northAlong: number;
  readonly number: string;
}

export function layOutOutdoorLot(layout: OutdoorLotLayout): LaidOutLot {
  return { spots: placedStallsOf(layout).map((stall) => laidOutSpotOf(layout, stall)), lanes: lanesOf(layout) };
}

function lanesOf({ frame, lanePoints, laneSegments, entrancePoint }: OutdoorLotLayout): DriveNetwork {
  return { points: lanePoints.map((point) => geoPositionOf(frame, point)), segments: laneSegments, entrancePoint };
}

function placedStallsOf({ rows, stallWidth }: OutdoorLotLayout): PlacedStall[] {
  const stallCountBySide = new Map<string, number>();
  return rows.flatMap((row) =>
    realSlotsOf(row).map((slot) => ({ row, northAlong: row.topAlong - slot * stallWidth, number: nextNumber(stallCountBySide, row) })),
  );
}

// 0-based from the north, skipped slots left out.
function realSlotsOf({ slotCount, skippedSlots = [] }: StallRow): number[] {
  return Array.from({ length: slotCount }, (_, slot) => slot).filter((slot) => !skippedSlots.includes(slot + 1));
}

// Each lane counts its west side 1, 3, 5… and its east side 2, 4, 6…, north to south, real stalls only.
function nextNumber(stallCountBySide: Map<string, number>, row: StallRow): string {
  const isWestSide = isWestOfLane(row);
  const side = `${row.laneCode}:${isWestSide ? 'west' : 'east'}`;
  const count = (stallCountBySide.get(side) ?? 0) + 1;
  stallCountBySide.set(side, count);
  return `${row.laneCode}-${isWestSide ? 2 * count - 1 : 2 * count}`;
}

// A row whose open end has the larger across coordinate faces east, onto a lane east of it.
function isWestOfLane({ drivingAcross, backAcross }: StallRow): boolean {
  return drivingAcross > backAcross;
}

function laidOutSpotOf(layout: OutdoorLotLayout, { row, northAlong, number }: PlacedStall): LaidOutSpot {
  const southAlong = northAlong - layout.stallWidth;
  const { drivingAcross, backAcross } = row;
  const cornerPoints: FramePoint[] = [
    { across: drivingAcross, along: northAlong },
    { across: drivingAcross, along: southAlong },
    { across: backAcross, along: southAlong },
    { across: backAcross, along: northAlong },
  ];
  const openEndMiddle = { across: drivingAcross, along: (northAlong + southAlong) / 2 };
  return {
    number,
    aisleCode: row.laneCode,
    corners: cornerPoints.map((point) => geoPositionOf(layout.frame, point)),
    distanceToExit: Math.round(metresBetween(openEndMiddle, exitPointOf(layout))),
  };
}

function exitPointOf({ lanePoints, exitPoint }: OutdoorLotLayout): FramePoint {
  const point = lanePoints[exitPoint];
  if (point === undefined) {
    throw new Error(`The exit point ${exitPoint} is not one of the ${lanePoints.length} lane points.`);
  }
  return point;
}
