import { describe, expect, it } from 'vitest';
import { EVENT_RETENTION_HOURS } from '../../src/domain/sessionEvents/SessionEvent.ts';
import { appendedSessionEvents, onlyAppendedSessionEvent } from './fakes/appendedSessionEvents.ts';
import { LOCK_NOT_AVAILABLE, ScriptedSql } from './fakes/scriptedSql.ts';
import {
  A2_CLAIMED,
  AISLE_A_ID,
  freeSpot,
  julieReportsA1,
  LOT_ID,
  lockedSession,
  MARC_ID,
  reportOn,
  reportWith,
  SESSION_ID,
  SPOT_A1_ID,
  SPOT_A2_ID,
  SPOT_A3_ID,
} from './fakes/spotTakenReportFixtures.ts';

describe('the spot-taken event in the visit log (story #170)', () => {
  const reassignedFromA1 = { reportedSpotId: SPOT_A1_ID, reportedSpotNumber: 'A-1', flaggedToCheck: true, outcome: 'REASSIGNED', newSpotId: SPOT_A2_ID, newSpotNumber: 'A-2' };

  it('logs A-1 reported, flagged to check, and A-2 as her new spot, after the reassignment and in its transaction', async () => {
    const sql = reportOn();

    await reportWith(sql);

    const event = onlyAppendedSessionEvent(sql);
    expect(event).toMatchObject({ sessionId: SESSION_ID, lotId: LOT_ID, kind: 'SPOT_REPORTED_TAKEN', payload: reassignedFromA1 });
    expect(sql.labels().at(-1)).toBe('append-session-event');
    expect(sql.transactionsOf('append-session-event')).toEqual(sql.transactionsOf('reassign-spot'));
  });

  it('dates the reassignment at the report, by the transaction clock, and purges it 90 days later', async () => {
    const sql = reportOn();

    await reportWith(sql);

    expect(onlyAppendedSessionEvent(sql).occurredAtText).toBe('from (select now() as occurred_at) step');
    expect(sql.statement('append-session-event')?.params).toContain(EVENT_RETENTION_HOURS);
  });

  it('names the spots the report read, never the number as she typed it', async () => {
    const sql = reportOn();

    await reportWith(sql, { ...julieReportsA1, spotNumber: ' a 1 ' });

    expect(onlyAppendedSessionEvent(sql).payload).toEqual(reassignedFromA1);
  });

  it('logs her second report on A-2 with the third spot as the new one', async () => {
    const onA2 = { ...lockedSession(), assigned_spot_id: SPOT_A2_ID, assigned_spot_number: 'A-2' };
    const secondReport = new ScriptedSql()
      .answer('read-session-lot', [{ lot_id: LOT_ID }])
      .answer('lock-reporting-session', [onA2])
      .answer('read-report-history', [{ reported: 1, spot_ids: [SPOT_A1_ID] }])
      .answer('flag-assigned-spot', [{ id: SPOT_A2_ID }])
      .answer('read-free-spots', [{ ...freeSpot('A-3', AISLE_A_ID, 10), id: SPOT_A3_ID }])
      .answer('claim-spot', [{ ...A2_CLAIMED, id: SPOT_A3_ID, number: 'A-3' }])
      .answer('reassign-spot', [{ id: SESSION_ID }]);

    await expect(reportWith(secondReport, { ...julieReportsA1, spotNumber: 'A-2' })).resolves.toMatchObject({ outcome: 'reassigned', spot: { number: 'A-3' } });

    expect(onlyAppendedSessionEvent(secondReport).payload).toEqual({
      reportedSpotId: SPOT_A2_ID,
      reportedSpotNumber: 'A-2',
      flaggedToCheck: true,
      outcome: 'REASSIGNED',
      newSpotId: SPOT_A3_ID,
      newSpotNumber: 'A-3',
    });
  });

  it('logs A-1 with no spot free and no new spot, dated by the question she is now asked', async () => {
    const sql = reportOn(lockedSession(), []);

    await reportWith(sql);

    const event = onlyAppendedSessionEvent(sql);
    expect(event.payload).toEqual({ reportedSpotId: SPOT_A1_ID, reportedSpotNumber: 'A-1', flaggedToCheck: true, outcome: 'NONE_FREE' });
    expect(event.occurredAtText).toMatch(/select "parked_at" from parking_session where id = \$\d+/);
    expect(sql.transactionsOf('append-session-event')).toEqual(sql.transactionsOf('ask-where-parked'));
  });

  it('says A-1 was not flagged to check when an operator moved it out of occupied before the report', async () => {
    const sql = reportOn(lockedSession('ENTRY_CONFIRMED', 'OCCUPIED_UNKNOWN'));

    await reportWith(sql);

    expect(onlyAppendedSessionEvent(sql).payload).toMatchObject({ reportedSpotNumber: 'A-1', flaggedToCheck: false, outcome: 'REASSIGNED' });
  });

  it.each([
    ['the same report sent again once moved to A-2', reportOn({ ...lockedSession(), assigned_spot_id: SPOT_A2_ID, assigned_spot_number: 'A-2' }), julieReportsA1],
    ['an entry not confirmed yet', reportOn(lockedSession('CREATED')), julieReportsA1],
    ['a driver already parked', reportOn(lockedSession('PARKED_PRESUMED')), julieReportsA1],
    ['a busy lot', reportOn().fail('lock-lot', LOCK_NOT_AVAILABLE), julieReportsA1],
    ["Marc reporting Julie's session", new ScriptedSql(), { ...julieReportsA1, driverId: MARC_ID }],
  ] as const)('logs nothing for %s', async (_case, sql, report) => {
    await reportWith(sql, report);

    expect(appendedSessionEvents(sql)).toEqual([]);
  });
});
