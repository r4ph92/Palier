import { describe, expect, it } from 'vitest';
import { driveNetworkOf } from '../../src/domain/lots/DriveNetworkShape.ts';
import { mapCornersOf } from '../../src/domain/lots/MapCorners.ts';
import { CEGEP_SOREL_TRACY_LAYOUT } from '../../src/seed/fixtures/cegepSorelTracyLayout.ts';
import { geoPositionOf } from '../../src/seed/lotFrame.ts';
import { layOutOutdoorLot, type LaidOutSpot } from '../../src/seed/outdoorLotLayout.ts';

const { spots, lanes } = layOutOutdoorLot(CEGEP_SOREL_TRACY_LAYOUT);
const { frame } = CEGEP_SOREL_TRACY_LAYOUT;

function spotNamed(number: string): LaidOutSpot | undefined {
  return spots.find((spot) => spot.number === number);
}

function numbersOf(aisleCode: string): string[] {
  return spots.filter((spot) => spot.aisleCode === aisleCode).map(({ number }) => number);
}

function numbered(aisleCode: string, first: number, last: number): string[] {
  return Array.from({ length: (last - first) / 2 + 1 }, (_, index) => `${aisleCode}-${first + 2 * index}`);
}

describe('the Cégep de Sorel-Tracy laid out from its frame (decision 064)', () => {
  it('lays out 172 spots, each with a unique number', () => {
    expect(spots).toHaveLength(172);
    expect(new Set(spots.map(({ number }) => number)).size).toBe(172);
  });

  it('numbers each lane’s west side odd and its east side even, north to south', () => {
    expect(numbersOf('A')).toEqual([...numbered('A', 1, 51), ...numbered('A', 2, 50)]);
    expect(numbersOf('B')).toEqual([...numbered('B', 1, 49), ...numbered('B', 2, 42)]);
    expect(numbersOf('C')).toEqual([...numbered('C', 1, 45), ...numbered('C', 2, 52)]);
    expect(numbersOf('D')).toEqual(numbered('D', 1, 51));
  });

  it('places A-1’s north corner on the lane at 46.0154542, -73.1479278', () => {
    expect(spotNamed('A-1')?.corners[0]?.latitude).toBeCloseTo(46.0154542, 7);
    expect(spotNamed('A-1')?.corners[0]?.longitude).toBeCloseTo(-73.1479278, 7);
  });

  it('gives each spot its driving side first, north then south, then its back, south then north', () => {
    expect(spotNamed('A-2')?.corners).toEqual([
      geoPositionOf(frame, { across: 13.5, along: 99 }),
      geoPositionOf(frame, { across: 13.5, along: 96.3 }),
      geoPositionOf(frame, { across: 19, along: 96.3 }),
      geoPositionOf(frame, { across: 19, along: 99 }),
    ]);
  });

  it('skips the tree island of the B east row: B-32 starts at the 18th slot', () => {
    expect(spotNamed('B-30')?.corners[0]).toEqual(geoPositionOf(frame, { across: 32.5, along: 86 - 14 * 2.7 }));
    expect(spotNamed('B-32')?.corners[0]).toEqual(geoPositionOf(frame, { across: 32.5, along: 86 - 17 * 2.7 }));
  });

  it('measures each spot’s distance to the exit from the middle of its open end', () => {
    expect(spotNamed('A-1')?.distanceToExit).toBe(133);
  });

  it('draws only corners and lanes the session read accepts', () => {
    expect(spots.every(({ corners }) => mapCornersOf(corners).kind === 'drawn')).toBe(true);
    expect(driveNetworkOf(lanes)).toEqual({ kind: 'drawn', shape: lanes });
    expect([lanes.points.length, lanes.segments.length, lanes.entrancePoint]).toEqual([13, 16, 0]);
  });

  it('starts the lanes at the entrance, north of lane A', () => {
    expect(lanes.points[0]).toEqual(geoPositionOf(frame, { across: 9.5, along: 108 }));
  });
});
