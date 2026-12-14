import { describe, expect, it } from 'vitest';
import { driveNetworkOf } from '../../src/domain/lots/DriveNetworkShape.ts';
import { mapCornersOf } from '../../src/domain/lots/MapCorners.ts';

const SOUTH_WEST = { latitude: 46.01456, longitude: -73.14835 };
const SOUTH_EAST = { latitude: 46.01455, longitude: -73.14828 };
const NORTH_EAST = { latitude: 46.01462, longitude: -73.14826 };
const NORTH_WEST = { latitude: 46.01463, longitude: -73.14833 };
const FOUR_CORNERS = [NORTH_EAST, SOUTH_EAST, SOUTH_WEST, NORTH_WEST];

const NETWORK = { points: [SOUTH_WEST, SOUTH_EAST, NORTH_EAST], segments: [[0, 1], [1, 2]], entrancePoint: 0 };

describe('spot map_corners at the read boundary (decision 064)', () => {
  it('reads four positions on the earth as drawn corners, in their stored order', () => {
    expect(mapCornersOf(FOUR_CORNERS)).toEqual({ kind: 'drawn', shape: FOUR_CORNERS });
  });

  it('keeps only the latitude and longitude of each corner', () => {
    const corners = FOUR_CORNERS.map((corner) => ({ ...corner, altitude: 12 }));

    expect(mapCornersOf(corners)).toEqual({ kind: 'drawn', shape: FOUR_CORNERS });
  });

  it.each([null, undefined])('reads %s as no corners, without a rejection', (stored) => {
    expect(mapCornersOf(stored)).toEqual({ kind: 'absent' });
  });

  it.each([
    { case: 'three corners', stored: FOUR_CORNERS.slice(0, 3) },
    { case: 'five corners', stored: [...FOUR_CORNERS, SOUTH_WEST] },
    { case: 'an object, not a list', stored: { corners: FOUR_CORNERS } },
    { case: 'a latitude past the pole', stored: [{ latitude: 91, longitude: -73 }, ...FOUR_CORNERS.slice(1)] },
    { case: 'a longitude past the antimeridian', stored: [{ latitude: 46, longitude: -181 }, ...FOUR_CORNERS.slice(1)] },
    { case: 'a latitude in text', stored: [{ latitude: '46.01', longitude: -73.1 }, ...FOUR_CORNERS.slice(1)] },
    { case: 'an infinite longitude', stored: [{ latitude: 46, longitude: Number.NEGATIVE_INFINITY }, ...FOUR_CORNERS.slice(1)] },
    { case: 'a missing longitude', stored: [{ latitude: 46 }, ...FOUR_CORNERS.slice(1)] },
    { case: 'a null corner', stored: [null, ...FOUR_CORNERS.slice(1)] },
  ])('rejects $case', ({ stored }) => {
    expect(mapCornersOf(stored)).toEqual({ kind: 'rejected' });
  });
});

describe('level drive_network at the read boundary (decision 064)', () => {
  it('reads valid points, segments and entrance as a drawn network', () => {
    expect(driveNetworkOf(NETWORK)).toEqual({ kind: 'drawn', shape: NETWORK });
  });

  it.each([null, undefined])('reads %s as no network, without a rejection', (stored) => {
    expect(driveNetworkOf(stored)).toEqual({ kind: 'absent' });
  });

  it.each([
    { case: 'a list instead of an object', stored: [NETWORK] },
    { case: 'a point off the earth', stored: { ...NETWORK, points: [SOUTH_WEST, { latitude: 120, longitude: 0 }, NORTH_EAST] } },
    { case: 'points that are not a list', stored: { ...NETWORK, points: SOUTH_WEST } },
    { case: 'no segment', stored: { ...NETWORK, segments: [] } },
    { case: 'a segment from a point to itself', stored: { ...NETWORK, segments: [[0, 1], [2, 2]] } },
    { case: 'a segment to a point past the last', stored: { ...NETWORK, segments: [[0, 3]] } },
    { case: 'a negative index', stored: { ...NETWORK, segments: [[-1, 1]] } },
    { case: 'a fractional index', stored: { ...NETWORK, segments: [[0, 1.5]] } },
    { case: 'a segment of three points', stored: { ...NETWORK, segments: [[0, 1, 2]] } },
    { case: 'an index in text', stored: { ...NETWORK, segments: [['0', 1]] } },
    { case: 'an entrance past the last point', stored: { ...NETWORK, entrancePoint: 3 } },
    { case: 'no entrance', stored: { points: NETWORK.points, segments: NETWORK.segments } },
  ])('rejects $case', ({ stored }) => {
    expect(driveNetworkOf(stored)).toEqual({ kind: 'rejected' });
  });
});
