import type { DriveSegment } from '@palier/shared-types';
import type { FramePoint } from '../lotFrame.ts';
import type { OutdoorLotLayout, StallRow } from '../outdoorLotLayout.ts';

// The east parking of the Cégep (OSM way 481677054), estimated from OSM and an aerial photo: to calibrate on site (decision 064).
const STALL_DEPTH = 5.5;

// Each row runs from its north end; its open end is on the lane, its back STALL_DEPTH away from it.
const ROWS: readonly StallRow[] = [
  { laneCode: 'A', drivingAcross: STALL_DEPTH, backAcross: 0, topAlong: 104, slotCount: 26 },
  { laneCode: 'A', drivingAcross: 13.5, backAcross: 13.5 + STALL_DEPTH, topAlong: 99, slotCount: 25 },
  { laneCode: 'B', drivingAcross: 24.5, backAcross: 24.5 - STALL_DEPTH, topAlong: 99, slotCount: 25 },
  { laneCode: 'B', drivingAcross: 32.5, backAcross: 32.5 + STALL_DEPTH, topAlong: 86, slotCount: 23, skippedSlots: [16, 17] },
  { laneCode: 'C', drivingAcross: 43.5, backAcross: 43.5 - STALL_DEPTH, topAlong: 86, slotCount: 23 },
  { laneCode: 'C', drivingAcross: 50.5, backAcross: 50.5 + STALL_DEPTH, topAlong: 88, slotCount: 26 },
  { laneCode: 'D', drivingAcross: 61.5, backAcross: 61.5 - STALL_DEPTH, topAlong: 88, slotCount: 26 },
];

// [across, along] in metres; the entrance is the first point, the exit the last.
const LANE_POINTS: readonly (readonly [number, number])[] = [
  [9.5, 108],
  [9.5, 102],
  [9.5, 27],
  [28.5, 102],
  [28.5, 92],
  [28.5, 27],
  [28.5, 20],
  [47, 92],
  [47, 20],
  [47, 12],
  [65, 92],
  [65, 12],
  [56, -20],
];

const LANE_SEGMENTS: readonly DriveSegment[] = [
  [0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [2, 5], [4, 7],
  [7, 8], [8, 9], [6, 8], [7, 10], [10, 11], [9, 11], [9, 12], [11, 12],
];

export const CEGEP_SOREL_TRACY_LAYOUT: OutdoorLotLayout = {
  frame: { origin: { latitude: 46.0145656, longitude: -73.1483492 }, bearingDegrees: 15.2 },
  stallWidth: 2.7,
  rows: ROWS,
  lanePoints: LANE_POINTS.map(([across, along]): FramePoint => ({ across, along })),
  laneSegments: LANE_SEGMENTS,
  entrancePoint: 0,
  exitPoint: LANE_POINTS.length - 1,
};

// Where the lot list pins the Cégep: the middle of the parking.
export const CEGEP_SOREL_TRACY_PIN: FramePoint = { across: 34, along: 60 };
