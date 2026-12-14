import { parseLotMap } from '../src/api/parseLotMap';
import { SPOT_A1, SPOT_B1, U_LANES, U_LOT } from './lotMapFixture';

describe('parseLotMap', () => {
  it('reads a map the API sent', () => {
    expect(parseLotMap(JSON.parse(JSON.stringify(U_LOT)))).toEqual(U_LOT);
  });

  it('reads nothing from an older API or a missing map', () => {
    expect(parseLotMap(undefined)).toBeNull();
    expect(parseLotMap(null)).toBeNull();
  });

  it('drops a spot it cannot draw and keeps the others', () => {
    const threeCorners = { ...SPOT_A1, corners: SPOT_A1.corners.slice(0, 3) };
    const offEarth = { ...SPOT_A1, number: 'A-3', corners: [...SPOT_A1.corners.slice(0, 3), { latitude: 91, longitude: 0 }] };

    expect(parseLotMap({ ...U_LOT, spots: [threeCorners, offEarth, SPOT_B1] })?.spots).toEqual([SPOT_B1]);
  });

  it('reads no map when no spot can be drawn', () => {
    expect(parseLotMap({ ...U_LOT, spots: [{ ...SPOT_A1, isFree: 'yes' }] })).toBeNull();
  });

  it('reads no map when the lanes cannot be followed', () => {
    const lanesWith = (change: object) => parseLotMap({ ...U_LOT, lanes: { ...U_LANES, ...change } });

    expect(lanesWith({ segments: [[0, 9]] })).toBeNull();
    expect(lanesWith({ segments: [[1, 1]] })).toBeNull();
    expect(lanesWith({ segments: [] })).toBeNull();
    expect(lanesWith({ entrancePoint: 4 })).toBeNull();
    expect(lanesWith({ points: [{ latitude: 'north', longitude: 0 }] })).toBeNull();
  });
});
