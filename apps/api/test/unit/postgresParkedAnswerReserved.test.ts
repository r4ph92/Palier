import { describe, expect, it } from 'vitest';
import { PostgresParkedAnswerRepository } from '../../src/infrastructure/postgres/PostgresParkedAnswerRepository.ts';
import { amelie } from './fakeDriverRepository.ts';
import { answeredSpotRow, answeringSessionRow } from './fakes/answerRows.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const SESSION_ID = '00000000-0000-4000-8000-000000000951';
const LOT_ID = '00000000-0000-4000-8000-000000000101';
const SPOT_B5_ID = '00000000-0000-4000-8000-0000000003b5';
const answerB5 = { sessionId: SESSION_ID, driverId: amelie.id, spotNumber: 'B-5' };

describe('PostgresParkedAnswerRepository refusing a reserved spot (story #125)', () => {
  const ELECTRIC_WITH_PERMIT = { is_electric: true, has_accessible_permit: true };
  const accessibleB5 = answeredSpotRow({ id: SPOT_B5_ID, number: 'B-5', is_accessible: true });

  function askedForB5(vehicleNeeds: Record<string, unknown> = {}) {
    return new ScriptedSql()
      .answer('read-session-lot', [{ lot_id: LOT_ID }])
      .answer('lock-answering-session', [answeringSessionRow(vehicleNeeds)])
      .answer('lock-answered-spot', [accessibleB5])
      .answer('occupy-answered-spot', [{ id: SPOT_B5_ID }])
      .answer('confirm-parked-spot', [{ id: SESSION_ID }]);
  }

  it('refuses a standard vehicle the accessible B-5 before any write', async () => {
    const sql = askedForB5();

    await expect(new PostgresParkedAnswerRepository(sql.database()).answer(answerB5)).resolves.toEqual({ outcome: 'spot-not-suitable' });

    expect(sql.labels()).toEqual(['read-session-lot', 'limit-lock-wait', 'lock-lot', 'lock-answering-session', 'lock-answered-spot']);
  });

  it('places Amélie, electric with a permit, on the accessible B-5', async () => {
    const sql = askedForB5(ELECTRIC_WITH_PERMIT);

    await expect(new PostgresParkedAnswerRepository(sql.database()).answer(answerB5)).resolves.toMatchObject({ outcome: 'confirmed' });

    expect(sql.statement('occupy-answered-spot')?.params).toEqual([false, false, false, SPOT_B5_ID]);
    expect(sql.count('confirm-parked-spot')).toBe(1);
  });

  it("reads the needs frozen on the session at entry and the spot's flags under the existing locks", async () => {
    const sql = askedForB5();

    await new PostgresParkedAnswerRepository(sql.database()).answer(answerB5);

    const sessionText = sql.statement('lock-answering-session')?.text;
    expect(sessionText).toMatch(/ps\.is_electric, ps\.has_accessible_permit, ps\.is_oversize/);
    expect(sessionText).not.toMatch(/\bvehicle\b/);
    expect(sessionText).toMatch(/for update of ps, assigned$/);
    expect(sql.statement('lock-answered-spot')?.text).toMatch(/spot\.is_ev, spot\.is_accessible, spot\.is_oversize/);
  });
});
