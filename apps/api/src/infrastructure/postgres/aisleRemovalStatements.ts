import { sql, type SQL } from 'drizzle-orm';
import type { AislePlacement } from '../../domain/dashboard/LotMapRepository.ts';
import { liveAisle } from './liveAisle.ts';
import { liveSpot } from './liveSpot.ts';
import { ownedParkingAisle, SPOT_NOT_IN_USE, SPOT_WITHOUT_HISTORY } from './lotSpotStatements.ts';

// A spot in use by #66's rule, or a driver asked where they parked about this aisle and not answered yet.
export const AISLE_IN_USE = sql`exists (select 1 from spot where spot.aisle_id = aisle.id and spot.lot_id = aisle.lot_id and ${liveSpot()} and not (${SPOT_NOT_IN_USE}))
  or exists (select 1 from parking_session asked where asked.parked_aisle_id = aisle.id and asked.lot_id = aisle.lot_id and asked.state = 'PARKED_UNCONFIRMED')`;

// One row for a live parking aisle of this operator's lot, none for the exit lane, a retired aisle or another lot's aisle.
export function readAisleUseStatement(operatorId: string, aisle: AislePlacement): SQL {
  return sql`select ${AISLE_IN_USE} as in_use from aisle cross join parking_lot where ${ownedParkingAisle(operatorId, aisle)}`;
}

// The aisle's spots that nothing ever pointed at go for good.
export function deleteAisleSpotsWithoutHistoryStatement({ lotId, aisleId }: AislePlacement): SQL {
  return sql`delete from spot where spot.aisle_id = ${aisleId} and spot.lot_id = ${lotId} and ${SPOT_WITHOUT_HISTORY}`;
}

// The others keep their row for their sessions, holds and reports, out of service like a retired spot (decision 035).
export function retireAisleSpotsStatement({ lotId, aisleId }: AislePlacement): SQL {
  return sql`
    update spot set retired_at = now(), state = 'OUT_OF_SERVICE', state_changed_at = now()
    where spot.aisle_id = ${aisleId} and spot.lot_id = ${lotId} and ${liveSpot()}`;
}

// An entry gate opening onto the aisle no longer starts the guide there; its foreign key would also block the delete.
export function clearAisleEntryGatesStatement({ lotId, aisleId }: AislePlacement): SQL {
  return sql`update gate set entry_aisle_id = null where gate.entry_aisle_id = ${aisleId} and gate.lot_id = ${lotId}`;
}

// No spot, retired or not, and no session that was once asked about it points at the aisle.
export const AISLE_WITHOUT_HISTORY = sql`not exists (select 1 from spot where spot.aisle_id = aisle.id and spot.lot_id = aisle.lot_id)
  and not exists (select 1 from parking_session asked where asked.parked_aisle_id = aisle.id and asked.lot_id = aisle.lot_id)`;

// No row when the aisle has history.
export function deleteAisleWithoutHistoryStatement({ lotId, aisleId }: AislePlacement): SQL {
  return sql`
    delete from aisle
    where aisle.id = ${aisleId} and aisle.lot_id = ${lotId} and ${AISLE_WITHOUT_HISTORY}
    returning aisle.id`;
}

// The code and the minor are free again: their unique indexes only cover live aisles.
export function retireAisleStatement({ lotId, aisleId }: AislePlacement): SQL {
  return sql`update aisle set retired_at = now() where aisle.id = ${aisleId} and aisle.lot_id = ${lotId} and ${liveAisle()}`;
}
