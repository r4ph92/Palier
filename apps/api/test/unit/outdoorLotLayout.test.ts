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

  it('numbers the west row of a double row odd and its east row even, from the south; the single row A 1, 2, 3…', () => {
    expect(numbersOf('A')).toEqual(Array.from({ length: 26 }, (_, index) => `A-${index + 1}`));
    expect(numbersOf('B')).toEqual([...numbered('B', 1, 49), ...numbered('B', 2, 50)]);
    expect(numbersOf('C')).toEqual([...numbered('C', 1, 41), ...numbered('C', 2, 46)]);
    expect(numbersOf('D')).toEqual([...numbered('D', 1, 51), ...numbered('D', 2, 52)]);
  });

  it('places A-1, the south end of the west row, at 46.0148691, -73.1481568', () => {
    expect(spotNamed('A-1')?.corners[0]?.latitude).toBeCloseTo(46.0148691, 7);
    expect(spotNamed('A-1')?.corners[0]?.longitude).toBeCloseTo(-73.1481568, 7);
  });

  it('gives each spot its driving side first, north then south, then its back, south then north', () => {
    expect(spotNamed('B-1')?.corners).toEqual([
      geoPositionOf(frame, { across: 13.5, along: 99 - 24 * 2.7 }),
      geoPositionOf(frame, { across: 13.5, along: 99 - 25 * 2.7 }),
      geoPositionOf(frame, { across: 19, along: 99 - 25 * 2.7 }),
      geoPositionOf(frame, { across: 19, along: 99 - 24 * 2.7 }),
    ]);
  });

  it('skips the tree island of the C west row: C-11 and C-13 sit on each side of it', () => {
    expect(spotNamed('C-11')?.corners[0]).toEqual(geoPositionOf(frame, { across: 32.5, along: 86 - 17 * 2.7 }));
    expect(spotNamed('C-13')?.corners[0]).toEqual(geoPositionOf(frame, { across: 32.5, along: 86 - 14 * 2.7 }));
  });

  it('measures each spot’s distance to the north-west exit from the middle of its open end', () => {
    expect(spotNamed('A-1')?.distanceToExit).toBe(73);
  });

  it('draws only corners and lanes the session read accepts', () => {
    expect(spots.every(({ corners }) => mapCornersOf(corners).kind === 'drawn')).toBe(true);
    expect(driveNetworkOf(lanes)).toEqual({ kind: 'drawn', shape: lanes });
    expect([lanes.points.length, lanes.segments.length, lanes.entrancePoint]).toEqual([13, 15, 12]);
  });

  it('starts the route at the south-west entrance', () => {
    expect(lanes.points[lanes.entrancePoint]).toEqual(geoPositionOf(frame, { across: 5, along: 20 }));
  });
});
