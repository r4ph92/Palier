import type { DriveNetwork, LotMap, MapSpot } from '@palier/shared-types';
import type { SpotState } from '../spots/spotStates.ts';
import { driveNetworkOf } from './DriveNetworkShape.ts';
import { mapCornersOf } from './MapCorners.ts';

// A live spot of the session spot's level with stored corners, ordered by aisle code then number.
export interface StoredMapSpot {
  readonly number: string;
  readonly aisleCode: string;
  readonly state: SpotState;
  readonly mapCorners: unknown;
}

// The session spot's level as stored for the GPS map; spots are only read when the level has a drive network.
export interface StoredLevelMap {
  readonly driveNetwork: unknown;
  readonly spots: readonly StoredMapSpot[];
}

export interface LotMapReading {
  readonly lotMap: LotMap | null;
  readonly isDriveNetworkRejected: boolean;
  readonly rejectedSpotNumbers: readonly string[];
}

export const NO_LEVEL_MAP: StoredLevelMap = { driveNetwork: null, spots: [] };

// A map needs lanes to route on and at least one spot to route to; anything less is served as no map (decision 064).
export function lotMapOf({ driveNetwork, spots }: StoredLevelMap): LotMapReading {
  const network = driveNetworkOf(driveNetwork);
  if (network.kind !== 'drawn') {
    return { lotMap: null, isDriveNetworkRejected: network.kind === 'rejected', rejectedSpotNumbers: [] };
  }
  const rejectedSpotNumbers: string[] = [];
  const mapSpots = spots.flatMap((stored) => {
    const corners = mapCornersOf(stored.mapCorners);
    if (corners.kind === 'rejected') {
      rejectedSpotNumbers.push(stored.number);
    }
    return corners.kind === 'drawn' ? [mapSpotOf(stored, corners.shape)] : [];
  });
  return { lotMap: lotMapOrNull(mapSpots, network.shape), isDriveNetworkRejected: false, rejectedSpotNumbers };
}

function lotMapOrNull(spots: readonly MapSpot[], lanes: DriveNetwork): LotMap | null {
  return spots.length === 0 ? null : { spots, lanes };
}

function mapSpotOf({ number, aisleCode, state }: StoredMapSpot, corners: MapSpot['corners']): MapSpot {
  return { number, aisleCode, corners, isFree: state === 'AVAILABLE' };
}
