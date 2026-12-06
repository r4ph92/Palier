import { describe, expect, it } from 'vitest';
import { PostgresParkedAnswerRepository } from '../../src/infrastructure/postgres/PostgresParkedAnswerRepository.ts';
import { ANSWER_SPOT_A1_ID, answeredSpotRow, answeringSessionRow } from './fakes/answerRows.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const ERIC_ID = '00000000-0000-4000-8000-000000000504';
const SESSION_ID = '00000000-0000-4000-8000-000000000951';
const LOT_ID = '00000000-0000-4000-8000-000000000101';
const SPOT_A5_ID = '00000000-0000-4000-8000-0000000003a5';

const ericAnswers = (spotNumber: string) => ({ sessionId: SESSION_ID, driverId: ERIC_ID, spotNumber });

// Éric reported A-1 taken, no other spot fits his vehicle: A-1 is occupied-unknown and flagged, he is asked where he parked.
function askedAfterReport(answeredSpot: Record<string, unknown>) {
  return new ScriptedSql()
    .answer('read-session-lot', [{ lot_id: LOT_ID }])
    .answer('lock-answering-session', [answeringSessionRow({ assigned_spot_state: 'OCCUPIED_UNKNOWN' })])
    .answer('lock-answered-spot', [answeredSpotRow(answeredSpot)])
    .answer('occupy-answered-spot', [{ id: answeredSpot.id }])
    .answer('confirm-parked-spot', [{ id: SESSION_ID }]);
}

const reportedA1 = { id: ANSWER_SPOT_A1_ID, number: 'A-1', aisle_code: 'A', state: 'OCCUPIED_UNKNOWN', reported_by_this_session: true };

function answerWith(sql: ScriptedSql, spotNumber: string) {
  return new PostgresParkedAnswerRepository(sql.database()).answer(ericAnswers(spotNumber));
}

describe('answering the spot this session reported taken (story #220)', () => {
  it('reads, under the spot lock, whether this very session reported the answered spot', async () => {
    const sql = askedAfterReport(reportedA1);

    await answerWith(sql, 'A-1');

    const lookup = sql.statement('lock-answered-spot');
    expect(lookup?.text).toMatch(/exists \(select 1 from parking_session_reported_spot reported where reported\.session_id = \$2 and reported\.spot_id = spot\.id\) as reported_by_this_session/);
    expect(lookup?.params.slice(0, 2)).toEqual([SESSION_ID, SESSION_ID]);
  });

  it('confirms Éric on A-1 and occupies it while keeping its check flag, time and reason', async () => {
    const sql = askedAfterReport(reportedA1);

    await expect(answerWith(sql, 'A-1')).resolves.toEqual({ outcome: 'confirmed', spot: { number: 'A-1', levelCode: 'P1', aisleCode: 'A' } });

    expect(sql.statement('occupy-answered-spot')?.params).toEqual([true, true, true, ANSWER_SPOT_A1_ID]);
    expect(sql.statement('confirm-parked-spot')?.params).toEqual([ANSWER_SPOT_A1_ID, SESSION_ID]);
  });

  it('still lifts the flag when Julie, asked after a wrong aisle without any report, names her assigned spot', async () => {
    const sql = askedAfterReport({ ...reportedA1, reported_by_this_session: false });

    await expect(answerWith(sql, 'A-1')).resolves.toMatchObject({ outcome: 'confirmed' });

    expect(sql.statement('occupy-answered-spot')?.params).toEqual([false, false, false, ANSWER_SPOT_A1_ID]);
  });

  it('still refuses the electric A-5 to Éric, without any write', async () => {
    const sql = askedAfterReport({ id: SPOT_A5_ID, number: 'A-5', aisle_code: 'A', is_ev: true });

    await expect(answerWith(sql, 'A-5')).resolves.toEqual({ outcome: 'spot-not-suitable' });

    expect(sql.count('occupy-answered-spot')).toBe(0);
    expect(sql.count('confirm-parked-spot')).toBe(0);
  });
});
