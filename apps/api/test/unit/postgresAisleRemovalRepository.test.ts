import { describe, expect, it } from 'vitest';
import { PostgresAisleRemovalRepository } from '../../src/infrastructure/postgres/PostgresAisleRemovalRepository.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const LAVOIE_OPERATOR = 'operator-lavoie';
const PARKING_DEMO = 'lot-demo';
const AISLE_B = 'aisle-b';
const placement = { lotId: PARKING_DEMO, aisleId: AISLE_B };

function removeWith(scripted: ScriptedSql, operatorId = LAVOIE_OPERATOR) {
  return new PostgresAisleRemovalRepository(scripted.database()).removeAisle(operatorId, placement);
}

function lockedDemo(): ScriptedSql {
  return new ScriptedSql().answer('lock-owned-lot', [{ id: PARKING_DEMO }]);
}

describe('removing an aisle in Postgres', () => {
  it('checks aisle B under the lot lock, then takes its spots and retires B when past visits name it', async () => {
    const scripted = lockedDemo().answer('read-aisle-use', [{ in_use: false }]).answer('delete-aisle-without-history', []);

    expect(await removeWith(scripted)).toBe('WRITTEN');

    expect(scripted.labels()).toEqual(['limit-lock-wait', 'lock-owned-lot', 'read-aisle-use', 'delete-aisle-spots-without-history', 'retire-aisle-spots', 'clear-aisle-entry-gates', 'delete-aisle-without-history', 'retire-aisle']);
    expect(scripted.statement('retire-aisle')?.text).toBe('update aisle set retired_at = now() where aisle.id = $1 and aisle.lot_id = $2 and aisle.retired_at is null');
    expect(scripted.statement('retire-aisle')?.params).toEqual([AISLE_B, PARKING_DEMO]);
  });

  it('deletes B outright when no spot and no session ever pointed at it', async () => {
    const scripted = lockedDemo().answer('read-aisle-use', [{ in_use: false }]).answer('delete-aisle-without-history', [{ id: AISLE_B }]);

    expect(await removeWith(scripted)).toBe('WRITTEN');

    expect(scripted.count('retire-aisle')).toBe(0);
    const deleted = scripted.statement('delete-aisle-without-history')?.text ?? '';
    expect(deleted).toMatch(/not exists \(select 1 from spot where spot\.aisle_id = aisle\.id and spot\.lot_id = aisle\.lot_id\)/);
    expect(deleted).toMatch(/not exists \(select 1 from parking_session asked where asked\.parked_aisle_id = aisle\.id and asked\.lot_id = aisle\.lot_id\)/);
  });

  it('keeps every spot a finished visit names, retired out of service, so its receipt and history still resolve', async () => {
    const scripted = lockedDemo().answer('read-aisle-use', [{ in_use: false }]).answer('delete-aisle-without-history', []);

    await removeWith(scripted);

    const deleted = scripted.statement('delete-aisle-spots-without-history');
    expect(deleted?.text).toMatch(/^delete from spot where spot\.aisle_id = \$1 and spot\.lot_id = \$2 and not exists \(select 1 from parking_session past where past\.assigned_spot_id = spot\.id/);
    expect(deleted?.text).toMatch(/past\.confirmed_spot_id = spot\.id[\s\S]*from spot_hold past[\s\S]*from parking_session_reported_spot past[\s\S]*from spot_service_change past/);
    const retired = scripted.statement('retire-aisle-spots');
    expect(retired?.text).toMatch(/update spot set retired_at = now\(\), state = 'OUT_OF_SERVICE', state_changed_at = now\(\)\s+where spot\.aisle_id = \$1 and spot\.lot_id = \$2 and spot\.retired_at is null/);
  });

  it('clears the entry gates opening onto B before deleting or retiring it, so no guide starts in a removed aisle', async () => {
    const scripted = lockedDemo().answer('read-aisle-use', [{ in_use: false }]).answer('delete-aisle-without-history', []);

    await removeWith(scripted);

    const cleared = scripted.statement('clear-aisle-entry-gates');
    expect(cleared?.text).toBe('update gate set entry_aisle_id = null where gate.entry_aisle_id = $1 and gate.lot_id = $2');
    expect(cleared?.params).toEqual([AISLE_B, PARKING_DEMO]);
  });

  it('reads a live parking aisle of the operator’s lot, in use by #66’s spot rule or by an unanswered question about it', async () => {
    const scripted = lockedDemo().answer('read-aisle-use', [{ in_use: false }]);

    await removeWith(scripted);

    const read = scripted.statement('read-aisle-use');
    expect(read?.text).toMatch(/where aisle\.id = \$\d+ and aisle\.lot_id = \$\d+ and not aisle\.is_exit_lane and aisle\.retired_at is null and parking_lot\.id = aisle\.lot_id and parking_lot\.operator_id = \$\d+$/);
    expect(read?.text).toMatch(/spot\.retired_at is null and not \(spot\.state in \('AVAILABLE', 'OUT_OF_SERVICE'\) and not/);
    expect(read?.text).toMatch(/asked\.parked_aisle_id = aisle\.id and asked\.lot_id = aisle\.lot_id and asked\.state = 'PARKED_UNCONFIRMED'/);
    expect(read?.params.slice(-3)).toEqual([AISLE_B, PARKING_DEMO, LAVOIE_OPERATOR]);
  });

  it('refuses AISLE_IN_USE and writes nothing while a spot of B is in use or a question points at B', async () => {
    const scripted = lockedDemo().answer('read-aisle-use', [{ in_use: true }]);

    expect(await removeWith(scripted)).toBe('AISLE_IN_USE');

    expect(scripted.labels()).toEqual(['limit-lock-wait', 'lock-owned-lot', 'read-aisle-use']);
  });

  it('answers AISLE_NOT_FOUND for the exit lane, a retired aisle or another lot’s aisle, and writes nothing', async () => {
    const scripted = lockedDemo().answer('read-aisle-use', []);

    expect(await removeWith(scripted)).toBe('AISLE_NOT_FOUND');

    expect(scripted.labels()).toEqual(['limit-lock-wait', 'lock-owned-lot', 'read-aisle-use']);
  });

  it('answers LOT_NOT_FOUND to another operator before reading the aisle', async () => {
    const scripted = new ScriptedSql();

    expect(await removeWith(scripted, 'operator-roy')).toBe('LOT_NOT_FOUND');

    expect(scripted.count('read-aisle-use')).toBe(0);
  });
});
