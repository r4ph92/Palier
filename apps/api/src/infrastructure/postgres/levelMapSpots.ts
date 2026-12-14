import { sql } from 'drizzle-orm';
import { NO_LEVEL_MAP, type StoredLevelMap, type StoredMapSpot } from '../../domain/lots/lotMapOf.ts';
import type { SpotState } from '../../domain/spots/spotStates.ts';
import type { Database } from './database.ts';
import { liveAisle } from './liveAisle.ts';
import { NATURAL_SPOT_ORDER } from './lotSpotStatements.ts';
import { liveSpot } from './liveSpot.ts';

interface MapSpotRow extends Record<string, unknown> {
  readonly number: string;
  readonly aisle_code: string;
  readonly state: SpotState;
  readonly map_corners: unknown;
}

// An indoor level has no drive network: its spots are not read at all.
export async function readLevelMap(database: Database, levelId: string, driveNetwork: unknown): Promise<StoredLevelMap> {
  if (driveNetwork === null || driveNetwork === undefined) {
    return NO_LEVEL_MAP;
  }
  return { driveNetwork, spots: await readMapSpots(database, levelId) };
}

async function readMapSpots(database: Database, levelId: string): Promise<StoredMapSpot[]> {
  const rows = await database.execute<MapSpotRow>(sql`
    select spot.number, aisle.code as aisle_code, spot.state, spot.map_corners
    from spot join aisle on aisle.id = spot.aisle_id
    where aisle.level_id = ${levelId} and spot.map_corners is not null and ${liveSpot()} and ${liveAisle()}
    order by aisle.code, ${NATURAL_SPOT_ORDER}`);
  return rows.map((row) => ({ number: row.number, aisleCode: row.aisle_code, state: row.state, mapCorners: row.map_corners }));
}
