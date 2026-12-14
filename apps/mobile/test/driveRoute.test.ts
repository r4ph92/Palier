import { driveRouteTo, spotOnMap } from '../src/lotMaps/driveRoute';
import { projectionAround } from '../src/lotMaps/geoProjection';
import { geoAt, LOT_ORIGIN, SPOT_B1, U_LANES, U_LOT } from './lotMapFixture';

const FRONT_TO_CENTER = 2.75;
const LANE_TO_B1_FRONT = 50 - 11.35;

function planePath(path: readonly { latitude: number; longitude: number }[]) {
  const projection = projectionAround(LOT_ORIGIN);
  return path.map((position) => {
    const { x, y } = projection.toPlane(position);
    return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
  });
}

describe('driveRouteTo', () => {
  it('starts at the entrance and follows the lanes to the middle of the spot when the phone has no position', () => {
    const route = driveRouteTo(U_LOT, SPOT_B1, null);

    expect(route?.startsAtEntrance).toBe(true);
    expect(route?.meters).toBeCloseTo(50 + 30 + LANE_TO_B1_FRONT + FRONT_TO_CENTER, 1);
    expect(planePath(route?.path ?? [])).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 50 },
      { x: 30, y: 50 },
      { x: 30, y: 11.35 },
      { x: 32.75, y: 11.35 },
    ]);
  });

  it('starts at the driver and joins the nearest lane', () => {
    const route = driveRouteTo(U_LOT, SPOT_B1, geoAt(2, 20));

    expect(route?.startsAtEntrance).toBe(false);
    expect(planePath(route?.path ?? []).slice(0, 2)).toEqual([
      { x: 2, y: 20 },
      { x: 0, y: 20 },
    ]);
    expect(route?.meters).toBeCloseTo(2 + 30 + 30 + LANE_TO_B1_FRONT + FRONT_TO_CENTER, 1);
  });

  it('drives straight along the lane when the driver is already on the spot’s lane', () => {
    const route = driveRouteTo(U_LOT, SPOT_B1, geoAt(30, 40));

    expect(route?.meters).toBeCloseTo(40 - 11.35 + FRONT_TO_CENTER, 1);
  });

  it('starts at the entrance when the phone is far from every lane', () => {
    const route = driveRouteTo(U_LOT, SPOT_B1, geoAt(200, 200));

    expect(route?.startsAtEntrance).toBe(true);
    expect(planePath(route?.path ?? [])[0]).toEqual({ x: 0, y: 0 });
  });

  it('finds no route to a spot whose lane does not connect to the driver', () => {
    const cut = { ...U_LOT, lanes: { ...U_LANES, segments: [[0, 1] as const, [2, 3] as const] } };

    expect(driveRouteTo(cut, SPOT_B1, null)).toBeNull();
  });
});

describe('spotOnMap', () => {
  it('finds the spot by number, null for a spot the map does not draw', () => {
    expect(spotOnMap(U_LOT, 'B-1')).toBe(SPOT_B1);
    expect(spotOnMap(U_LOT, 'C-9')).toBeNull();
  });
});
