import { planArrowOf, planGeometryOf } from '../src/parkingSessions/planGeometry';
import type { PlanAisle } from '@palier/shared-types';
import { parkingDemoP1Plan } from './fakeParkingSessionClient';

const [aisleA, aisleB] = parkingDemoP1Plan.aisles as [PlanAisle, PlanAisle];

describe('planGeometryOf', () => {
  it('frames aisles A and B of level P1 inside their bounding box', () => {
    const geometry = planGeometryOf(parkingDemoP1Plan.aisles);

    expect(geometry?.aspectRatio).toBeCloseTo(100 / 90);
    expect(geometry?.frames.map(({ aisle, ...frame }) => [aisle.code, frame])).toEqual([
      ['A', { left: '0%', top: '0%', width: '100%', height: `${(40 / 90) * 100}%` }],
      ['B', { left: '0%', top: `${(50 / 90) * 100}%`, width: '100%', height: `${(40 / 90) * 100}%` }],
    ]);
  });

  it('ignores the offset of a level drawn away from the grid origin', () => {
    const shifted = [{ code: 'C', beaconMinor: 3, rectangle: { x: 200, y: 300, width: 50, height: 25 } }];

    expect(planGeometryOf(shifted)).toEqual({ aspectRatio: 2, frames: [{ aisle: shifted[0], left: '0%', top: '0%', width: '100%', height: '100%' }] });
  });

  it('leaves undrawn aisles out of the drawing', () => {
    const aisles = [{ ...aisleA, rectangle: null }, aisleB];

    expect(planGeometryOf(aisles)?.frames.map(({ aisle }) => aisle.code)).toEqual(['B']);
  });

  it('draws nothing when no aisle has a rectangle', () => {
    expect(planGeometryOf(parkingDemoP1Plan.aisles.map((aisle) => ({ ...aisle, rectangle: null })))).toBeNull();
  });
});

describe('planArrowOf', () => {
  const aisleC: PlanAisle = { code: 'C', beaconMinor: 3, rectangle: { x: 0, y: 100, width: 100, height: 40 } };

  it('runs from the centre of aisle A down to the centre of aisle B', () => {
    expect(planArrowOf(parkingDemoP1Plan.aisles, 'A', 'B')).toEqual({ left: '25%', top: '50%', width: '50%', angle: '90deg' });
  });

  it('turns around when the driver is in an aisle past the assigned one', () => {
    const aisles = [aisleA, aisleB, aisleC];

    expect(planArrowOf(aisles, 'C', 'B')?.angle).toBe('-90deg');
    expect(planArrowOf(aisles, 'A', 'B')?.angle).toBe('90deg');
  });

  it('measures the angle in the level’s proportions, not in percentages of a wide drawing', () => {
    const left = { code: 'L', beaconMinor: 1, rectangle: { x: 0, y: 0, width: 10, height: 10 } };
    const right = { code: 'R', beaconMinor: 2, rectangle: { x: 90, y: 0, width: 10, height: 10 } };

    expect(planArrowOf([left, right], 'L', 'R')).toEqual({ left: '5%', top: '50%', width: '90%', angle: '0deg' });
    expect(planArrowOf([left, right], 'R', 'L')?.angle).toBe('180deg');
  });

  it('keeps a diagonal at its true angle on a level twice as wide as it is deep', () => {
    const corner = { code: 'L', beaconMinor: 1, rectangle: { x: 0, y: 0, width: 10, height: 10 } };
    const farCorner = { code: 'R', beaconMinor: 2, rectangle: { x: 190, y: 90, width: 10, height: 10 } };

    const angle = planArrowOf([corner, farCorner], 'L', 'R')?.angle ?? '';

    expect(parseFloat(angle)).toBeCloseTo((Math.atan2(90, 190) * 180) / Math.PI);
  });

  it('draws no arrow inside the assigned aisle', () => {
    expect(planArrowOf(parkingDemoP1Plan.aisles, 'B', 'B')).toBeNull();
  });

  it('draws no arrow from or to an aisle without a rectangle', () => {
    const aisles = [{ ...aisleA, rectangle: null }, aisleB];

    expect(planArrowOf(aisles, 'A', 'B')).toBeNull();
    expect(planArrowOf(aisles, 'B', 'A')).toBeNull();
    expect(planArrowOf(aisles, 'Z', 'B')).toBeNull();
  });
});
