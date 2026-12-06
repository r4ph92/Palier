import { sql, type SQL } from 'drizzle-orm';
import type { ActiveEntrySessionState } from '@palier/shared-types/entries';
import type { AislePlacement } from '../../domain/dashboard/LotMapRepository.ts';
import { liveAisle } from './liveAisle.ts';

// Scanned at the entry gate, or through it and not yet walked away from the car: the driver's app has not read the minors yet.
const BEFORE_WALK_STATES = ['CREATED', 'ENTRY_CONFIRMED'] as const satisfies readonly ActiveEntrySessionState[];

export function readEnteringVehicleStatement(lotId: string): SQL {
  const states = sql.join(BEFORE_WALK_STATES.map((state) => sql`${state}`), sql`, `);
  return sql`select 1 as entering from parking_session where lot_id = ${lotId} and state in (${states}) limit 1`;
}

// No row when the aisle is not one of this operator's lot, is retired, or is the exit lane, whose minor stays 0.
export function changeAisleMinorStatement(operatorId: string, { lotId, aisleId }: AislePlacement, beaconMinor: number): SQL {
  return sql`
    update aisle set beacon_minor = ${beaconMinor}
    from parking_lot
    where aisle.id = ${aisleId} and aisle.lot_id = ${lotId} and aisle.is_exit_lane = false and ${liveAisle()}
      and parking_lot.id = aisle.lot_id and parking_lot.operator_id = ${operatorId}
    returning aisle.id`;
}
