import type { EntrySessionState } from '@palier/shared-types';
import type { SpotTakenReport } from '../../../src/domain/parkingSessions/SpotTakenReport.ts';
import type { SpotState } from '../../../src/domain/spots/spotStates.ts';
import { PostgresSpotTakenReportRepository } from '../../../src/infrastructure/postgres/PostgresSpotTakenReportRepository.ts';
import { freeSpotFixture, freeSpotRowOf } from './freeSpotFixture.ts';
import { ScriptedSql } from './scriptedSql.ts';

export const JULIE_ID = '00000000-0000-4000-8000-000000000501';
export const MARC_ID = '00000000-0000-4000-8000-000000000502';
export const SESSION_ID = '00000000-0000-4000-8000-000000000951';
export const LOT_ID = '00000000-0000-4000-8000-000000000101';
export const AISLE_A_ID = '00000000-0000-4000-8000-0000000002a1';
export const AISLE_B_ID = '00000000-0000-4000-8000-0000000002b1';
export const SPOT_A1_ID = '00000000-0000-4000-8000-0000000003a1';
export const SPOT_A2_ID = '00000000-0000-4000-8000-0000000003a2';
export const SPOT_A3_ID = '00000000-0000-4000-8000-0000000003a3';

export const julieReportsA1: SpotTakenReport = { sessionId: SESSION_ID, driverId: JULIE_ID, spotNumber: 'A-1' };

export function lockedSession(state: EntrySessionState = 'ENTRY_CONFIRMED', assignedSpotState: SpotState = 'OCCUPIED') {
  return {
    state,
    assigned_spot_id: SPOT_A1_ID,
    assigned_spot_number: 'A-1',
    assigned_spot_state: assignedSpotState,
    assigned_aisle_id: AISLE_A_ID,
    is_electric: false,
    has_accessible_permit: false,
    is_oversize: false,
  };
}

export function freeSpot(number: string, aisleId: string, distanceToExit: number) {
  return freeSpotRowOf(freeSpotFixture(number, { id: `spot-${number}`, aisleId, distanceToExit }));
}

export const A2_FREE = { ...freeSpot('A-2', AISLE_A_ID, 10), id: SPOT_A2_ID };
export const A2_CLAIMED = { id: SPOT_A2_ID, number: 'A-2', aisle_code: 'A', level_code: 'P1' };

export function reportOn(session = lockedSession(), freeSpots: readonly Record<string, unknown>[] = [A2_FREE, freeSpot('B-1', AISLE_B_ID, 5)], reportedCount = 0) {
  return new ScriptedSql()
    .answer('read-session-lot', [{ lot_id: LOT_ID }])
    .answer('lock-reporting-session', [session])
    .answer('read-report-history', [{ reported: reportedCount }])
    .answer('flag-assigned-spot', [{ id: SPOT_A1_ID }])
    .answer('read-free-spots', freeSpots)
    .answer('claim-spot', [A2_CLAIMED])
    .answer('reassign-spot', [{ id: SESSION_ID }])
    .answer('ask-where-parked', [{ id: SESSION_ID }]);
}

export function reportWith(sql: ScriptedSql, report: SpotTakenReport = julieReportsA1) {
  return new PostgresSpotTakenReportRepository(sql.database()).report(report);
}

