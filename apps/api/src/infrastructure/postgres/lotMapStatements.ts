import { sql, type SQL } from 'drizzle-orm';
import type { AisleDraft, AisleEdit } from '@palier/shared-types/aisleDraft';
import { EXIT_LANE_CODE, EXIT_LANE_MINOR } from '@palier/shared-types/beacons';
import { MAX_LEVELS_PER_LOT } from '@palier/shared-types/levelDraft';
import type { AislePlacement, LevelPlacement } from '../../domain/dashboard/LotMapRepository.ts';
import type { RecordedBatteryReading } from '../../domain/equipment/batteryReadings.ts';
import { beaconBatteryAssignment } from './beaconBatteryAssignment.ts';
import { liveAisle } from './liveAisle.ts';
import { liveLevel } from './liveLevel.ts';
import { liveSpot } from './liveSpot.ts';
import type { OwnedLot } from './lockParkingLot.ts';

// Live levels in display order, live aisles by code with the exit lane last; a lot with no level reads as one row of nulls.
// The spot count is the aisle's live spots, the ones a removal takes with it.
export function readLotMapStatement({ operatorId, lotId }: OwnedLot): SQL {
  return sql`
    select parking_lot.name as lot_name, parking_lot.beacon_major,
      level.id as level_id, level.code as level_code, level.display_order,
      aisle.id as aisle_id, aisle.code as aisle_code, aisle.beacon_minor, aisle.is_exit_lane, aisle.map_polygon,
      aisle.beacon_battery_percent, aisle.beacon_battery_reported_at,
      (select count(*)::int from spot where spot.aisle_id = aisle.id and spot.lot_id = aisle.lot_id and ${liveSpot()}) as spot_count
    from parking_lot
    left join level on level.lot_id = parking_lot.id and ${liveLevel()}
    left join aisle on aisle.level_id = level.id and ${liveAisle()}
    where parking_lot.id = ${lotId} and parking_lot.operator_id = ${operatorId}
    order by level.display_order, level.code, aisle.is_exit_lane, aisle.code`;
}

// Appends after the last live level; no row when the lot already has MAX_LEVELS_PER_LOT live levels.
export function insertLevelStatement({ operatorId, lotId }: OwnedLot, code: string): SQL {
  return sql`
    insert into level (lot_id, code, display_order)
    select parking_lot.id, ${code}, coalesce(max(level.display_order), 0) + 1
    from parking_lot
    left join level on level.lot_id = parking_lot.id and ${liveLevel()}
    where parking_lot.id = ${lotId} and parking_lot.operator_id = ${operatorId}
    group by parking_lot.id
    having count(level.id) < ${MAX_LEVELS_PER_LOT}
    returning id`;
}

// Minor 0 is unique per lot and only the exit lane's (aisle_beacon_minor_matches_lane), so a lot that has one keeps it.
// The conflict names the columns and predicate of the partial index AISLE_MINOR_UNIQUE: ON CONSTRAINT cannot name an index.
export function insertExitLaneStatement(operatorId: string, levelId: string): SQL {
  return sql`
    insert into aisle (level_id, lot_id, code, beacon_minor, is_exit_lane)
    select level.id, level.lot_id, ${EXIT_LANE_CODE}, ${EXIT_LANE_MINOR}, true
    from level
    join parking_lot on parking_lot.id = level.lot_id
    where level.id = ${levelId} and ${liveLevel()} and parking_lot.operator_id = ${operatorId}
    on conflict (lot_id, beacon_minor) where retired_at is null do nothing`;
}

// Live levels in display order, the order the map shows.
export function readLevelIdsStatement({ operatorId, lotId }: OwnedLot): SQL {
  return sql`
    select level.id from level
    join parking_lot on parking_lot.id = level.lot_id
    where level.lot_id = ${lotId} and ${liveLevel()} and parking_lot.operator_id = ${operatorId}
    order by level.display_order, level.code`;
}

// One statement renumbers every level from its place in the list, so no reader sees half an order.
export function reorderLevelsStatement({ operatorId, lotId }: OwnedLot, levelIds: readonly string[]): SQL {
  const ids = sql.join(levelIds.map((id) => sql`${id}`), sql`, `);
  return sql`
    update level set display_order = ordered.position::int
    from unnest(array[${ids}]::uuid[]) with ordinality as ordered(id, position), parking_lot
    where level.id = ordered.id and level.lot_id = ${lotId} and ${liveLevel()}
      and parking_lot.id = level.lot_id and parking_lot.operator_id = ${operatorId}`;
}

// No row when the level is retired or not one of this lot's.
export function insertAisleStatement(operatorId: string, { lotId, levelId }: LevelPlacement, aisle: AisleDraft): SQL {
  return sql`
    insert into aisle (level_id, lot_id, code, beacon_minor, map_polygon)
    select level.id, level.lot_id, ${aisle.code}, ${aisle.beaconMinor}, ${JSON.stringify(aisle.rectangle)}::jsonb
    from level
    join parking_lot on parking_lot.id = level.lot_id
    where level.id = ${levelId} and level.lot_id = ${lotId} and ${liveLevel()} and parking_lot.operator_id = ${operatorId}
    returning id`;
}

// No row when the level is retired or not one of this operator's lot.
export function renameLevelStatement(operatorId: string, { lotId, levelId }: LevelPlacement, code: string): SQL {
  return sql`
    update level set code = ${code}
    from parking_lot
    where level.id = ${levelId} and level.lot_id = ${lotId} and ${liveLevel()} and parking_lot.id = level.lot_id and parking_lot.operator_id = ${operatorId}
    returning level.id`;
}

// No row for the exit lane, a retired aisle or an aisle that is not one of this operator's lot; the beacon minor stays.
export function editAisleStatement(operatorId: string, { lotId, aisleId }: AislePlacement, { code, rectangle }: AisleEdit): SQL {
  return sql`
    update aisle set code = ${code}, map_polygon = ${JSON.stringify(rectangle)}::jsonb
    from parking_lot
    where aisle.id = ${aisleId} and aisle.lot_id = ${lotId} and not aisle.is_exit_lane and ${liveAisle()}
      and parking_lot.id = aisle.lot_id and parking_lot.operator_id = ${operatorId}
    returning aisle.id`;
}

// Ownership alone, without the lot lock: names the refusal of a battery reading that changed no row.
export function readOwnedLotIdStatement({ operatorId, lotId }: OwnedLot): SQL {
  return sql`select parking_lot.id from parking_lot where parking_lot.id = ${lotId} and parking_lot.operator_id = ${operatorId}`;
}

// No row when the aisle is retired or not one of this operator's lot.
export function recordAisleBatteryStatement(operatorId: string, { lotId, aisleId }: AislePlacement, reading: RecordedBatteryReading): SQL {
  return sql`
    update aisle set ${beaconBatteryAssignment(reading)}
    from parking_lot
    where aisle.id = ${aisleId} and aisle.lot_id = ${lotId} and ${liveAisle()} and parking_lot.id = aisle.lot_id and parking_lot.operator_id = ${operatorId}
    returning aisle.id`;
}
