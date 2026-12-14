import type { DriveNetwork, DriveSegment, GeoPosition } from '@palier/shared-types';
import { geoPositionOf, metresBetween, type FramePoint, type LotFrame } from './lotFrame.ts';

// One row of stalls side by side, run from its north end southward.
export interface StallRow {
  readonly aisleCode: string;
  // How the row counts within its aisle: the two halves of a double row share it, one odd and one even.
  readonly numbering: 'odd' | 'even' | 'all';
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
  // The end each row counts its stalls from, so the first numbers sit where drivers arrive.
  readonly numberedFrom: 'north' | 'south';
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

function placedStallsOf({ rows, stallWidth, numberedFrom }: OutdoorLotLayout): PlacedStall[] {
  const stallCountBySide = new Map<string, number>();
  return rows.flatMap((row) => {
    const slots = numberedFrom === 'south' ? realSlotsOf(row).reverse() : realSlotsOf(row);
    return slots.map((slot) => ({ row, northAlong: row.topAlong - slot * stallWidth, number: nextNumber(stallCountBySide, row) }));
  });
}

// 0-based from the north, skipped slots left out.
function realSlotsOf({ slotCount, skippedSlots = [] }: StallRow): number[] {
  return Array.from({ length: slotCount }, (_, slot) => slot).filter((slot) => !skippedSlots.includes(slot + 1));
}

// Real stalls only: an odd row counts 1, 3, 5…, an even row 2, 4, 6…, a row alone in its aisle 1, 2, 3….
function nextNumber(stallCountBySide: Map<string, number>, row: StallRow): string {
  const side = `${row.aisleCode}:${row.numbering}`;
  const count = (stallCountBySide.get(side) ?? 0) + 1;
  stallCountBySide.set(side, count);
  return `${row.aisleCode}-${numberAt(count, row.numbering)}`;
}

function numberAt(count: number, numbering: StallRow['numbering']): number {
  if (numbering === 'all') {
    return count;
  }
  return numbering === 'odd' ? 2 * count - 1 : 2 * count;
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
    aisleCode: row.aisleCode,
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
