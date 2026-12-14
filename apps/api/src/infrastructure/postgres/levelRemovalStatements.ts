import { sql, type SQL } from 'drizzle-orm';
import type { LevelPlacement } from '../../domain/dashboard/LotMapRepository.ts';
import { AISLE_IN_USE, AISLE_WITHOUT_HISTORY } from './aisleRemovalStatements.ts';
import { liveAisle } from './liveAisle.ts';
import { liveLevel } from './liveLevel.ts';
import { liveSpot } from './liveSpot.ts';
import { SPOT_WITHOUT_HISTORY } from './lotSpotStatements.ts';

// An aisle of the level by its placement, retired or not, the exit lane included.
function aisleOfLevel({ lotId, levelId }: LevelPlacement): SQL {
  return sql`aisle.level_id = ${levelId} and aisle.lot_id = ${lotId}`;
}

const LEVEL_IN_USE = sql`exists (select 1 from aisle where aisle.level_id = level.id and aisle.lot_id = level.lot_id and ${liveAisle()} and (${AISLE_IN_USE}))`;
const LAST_LEVEL = sql`not exists (select 1 from level other where other.lot_id = level.lot_id and other.id <> level.id and ${liveLevel('other')})`;

// One row for a live level of this operator's lot, none for a retired level or another lot's level.
export function readLevelUseStatement(operatorId: string, { lotId, levelId }: LevelPlacement): SQL {
  return sql`
    select ${LEVEL_IN_USE} as in_use, ${LAST_LEVEL} as is_last_level, parking_lot.is_online
    from level join parking_lot on parking_lot.id = level.lot_id
    where level.id = ${levelId} and level.lot_id = ${lotId} and ${liveLevel()} and parking_lot.operator_id = ${operatorId}`;
}

// The spots of the level's aisles that nothing ever pointed at go for good.
export function deleteLevelSpotsWithoutHistoryStatement(level: LevelPlacement): SQL {
  return sql`
    delete from spot using aisle
    where aisle.id = spot.aisle_id and aisle.lot_id = spot.lot_id and ${aisleOfLevel(level)} and ${SPOT_WITHOUT_HISTORY}`;
}

// The others keep their row for their history, out of service like a retired spot (decision 035).
export function retireLevelSpotsStatement(level: LevelPlacement): SQL {
  return sql`
    update spot set retired_at = now(), state = 'OUT_OF_SERVICE', state_changed_at = now()
    from aisle
    where aisle.id = spot.aisle_id and aisle.lot_id = spot.lot_id and ${aisleOfLevel(level)} and ${liveSpot()}`;
}

// Like an aisle's removal (decision 063): the entry gates opening onto the level's aisles lose their starting point.
export function clearLevelEntryGatesStatement(level: LevelPlacement): SQL {
  return sql`update gate set entry_aisle_id = null from aisle where gate.entry_aisle_id = aisle.id and gate.lot_id = aisle.lot_id and ${aisleOfLevel(level)}`;
}

export function deleteLevelAislesWithoutHistoryStatement(level: LevelPlacement): SQL {
  return sql`delete from aisle where ${aisleOfLevel(level)} and not aisle.is_exit_lane and ${AISLE_WITHOUT_HISTORY}`;
}

// Their codes and minors are free again, like a retired aisle's (decision 050).
export function retireLevelAislesStatement(level: LevelPlacement): SQL {
  return sql`update aisle set retired_at = now() where ${aisleOfLevel(level)} and not aisle.is_exit_lane and ${liveAisle()}`;
}

// The exit lane keeps its id, minor 0 and battery reading on the first remaining level; no row when no other level remains.
export function moveExitLaneStatement(level: LevelPlacement): SQL {
  return sql`
    update aisle set level_id = first_remaining.id
    from (
      select other.id from level other
      where other.lot_id = ${level.lotId} and other.id <> ${level.levelId} and ${liveLevel('other')}
      order by other.display_order, other.code limit 1
    ) as first_remaining
    where ${aisleOfLevel(level)} and aisle.is_exit_lane`;
}

// Run after the move, so it only finds the exit lane of a last level: no spot or driver's question ever names the exit lane.
export function deleteExitLaneStatement(level: LevelPlacement): SQL {
  return sql`delete from aisle where ${aisleOfLevel(level)} and aisle.is_exit_lane`;
}

// No row when a retired aisle still points at the level.
export function deleteLevelWithoutHistoryStatement({ lotId, levelId }: LevelPlacement): SQL {
  return sql`
    delete from level
    where level.id = ${levelId} and level.lot_id = ${lotId}
      and not exists (select 1 from aisle where aisle.level_id = level.id and aisle.lot_id = level.lot_id)
    returning level.id`;
}

// The code is free again: its unique index only covers live levels.
export function retireLevelStatement({ lotId, levelId }: LevelPlacement): SQL {
  return sql`update level set retired_at = now() where level.id = ${levelId} and level.lot_id = ${lotId} and ${liveLevel()}`;
}

// The remaining levels keep their order, numbered again from 1, so the first of them is first everywhere.
export function renumberLevelsStatement(lotId: string): SQL {
  return sql`
    update level set display_order = ranked.position::int
    from (
      select other.id, row_number() over (order by other.display_order, other.code) as position
      from level other where other.lot_id = ${lotId} and ${liveLevel('other')}
    ) as ranked
    where level.id = ranked.id and level.lot_id = ${lotId}`;
}
