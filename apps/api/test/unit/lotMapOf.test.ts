import { describe, expect, it } from 'vitest';
import { lotMapOf, NO_LEVEL_MAP, type StoredMapSpot } from '../../src/domain/lots/lotMapOf.ts';

const CORNERS = [
  { latitude: 46.01462, longitude: -73.14826 },
  { latitude: 46.01455, longitude: -73.14828 },
  { latitude: 46.01456, longitude: -73.14835 },
  { latitude: 46.01463, longitude: -73.14833 },
];
const NETWORK = { points: CORNERS.slice(0, 2), segments: [[0, 1]], entrancePoint: 0 };

function storedSpot(number: string, overrides: Partial<StoredMapSpot> = {}): StoredMapSpot {
  return { number, aisleCode: number.slice(0, 1), state: 'AVAILABLE', mapCorners: CORNERS, ...overrides };
}

describe('the GPS map of the session spot’s level (decision 064)', () => {
  it('maps every spot with corners, free only when available, in the stored order', () => {
    const spots = [storedSpot('A-1'), storedSpot('A-2', { state: 'OCCUPIED' }), storedSpot('B-1', { state: 'HELD' })];

    expect(lotMapOf({ driveNetwork: NETWORK, spots })).toEqual({
      lotMap: {
        spots: [
          { number: 'A-1', aisleCode: 'A', corners: CORNERS, isFree: true },
          { number: 'A-2', aisleCode: 'A', corners: CORNERS, isFree: false },
          { number: 'B-1', aisleCode: 'B', corners: CORNERS, isFree: false },
        ],
        lanes: NETWORK,
      },
      isDriveNetworkRejected: false,
      rejectedSpotNumbers: [],
    });
  });

  it('serves no map, and rejects nothing, for an indoor level without a network', () => {
    expect(lotMapOf(NO_LEVEL_MAP)).toEqual({ lotMap: null, isDriveNetworkRejected: false, rejectedSpotNumbers: [] });
  });

  it('serves no map when the network is unusable, and says so', () => {
    expect(lotMapOf({ driveNetwork: { ...NETWORK, entrancePoint: 9 }, spots: [storedSpot('A-1')] })).toEqual({
      lotMap: null,
      isDriveNetworkRejected: true,
      rejectedSpotNumbers: [],
    });
  });

  it('leaves a spot with unusable corners off the map and names it', () => {
    const spots = [storedSpot('A-1', { mapCorners: CORNERS.slice(0, 3) }), storedSpot('A-3')];

    const reading = lotMapOf({ driveNetwork: NETWORK, spots });

    expect(reading.lotMap?.spots.map(({ number }) => number)).toEqual(['A-3']);
    expect(reading.rejectedSpotNumbers).toEqual(['A-1']);
  });

  it('serves no map when no spot of the level has usable corners', () => {
    const spots = [storedSpot('A-1', { mapCorners: null }), storedSpot('A-3', { mapCorners: 'square' })];

    expect(lotMapOf({ driveNetwork: NETWORK, spots })).toEqual({ lotMap: null, isDriveNetworkRejected: false, rejectedSpotNumbers: ['A-3'] });
  });
});
