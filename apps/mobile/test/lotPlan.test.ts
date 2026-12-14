import { isOnPlan, planOf } from '../src/lotMaps/lotPlan';
import { geoAt, U_LOT } from './lotMapFixture';

describe('planOf', () => {
  const plan = planOf(U_LOT);

  it('frames the lanes and spots with a margin, rows running up the screen', () => {
    expect(plan.width).toBeCloseTo(49, 1);
    expect(plan.height).toBeCloseTo(58, 1);
  });

  it('puts north at the top, so the far end of the lanes is above the entrance', () => {
    const farEnd = plan.toPlan(geoAt(0, 50));
    expect(farEnd.y).toBeLessThan(plan.entrance.y);
    expect(plan.entrance).toEqual({ x: expect.closeTo(9.5, 1), y: expect.closeTo(54, 1) });
  });

  it('turns each spot into an upright cell, deep across the row and narrow along it', () => {
    const b1 = plan.spots.find(({ number }) => number === 'B-1');
    expect(b1?.rectangle.width).toBeCloseTo(5.5, 1);
    expect(b1?.rectangle.height).toBeCloseTo(2.7, 1);
    expect(b1?.isFree).toBe(false);
  });

  it('knows when a point falls outside the drawing', () => {
    expect(isOnPlan(plan, plan.toPlan(geoAt(2, 20)))).toBe(true);
    expect(isOnPlan(plan, plan.toPlan(geoAt(-200, 20)))).toBe(false);
  });
});
