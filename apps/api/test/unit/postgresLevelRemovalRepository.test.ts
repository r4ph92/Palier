import { describe, expect, it } from 'vitest';
import { PostgresLevelRemovalRepository } from '../../src/infrastructure/postgres/PostgresLevelRemovalRepository.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const LAVOIE_OPERATOR = 'operator-lavoie';
const PARKING_DEMO = 'lot-demo';
const LEVEL_P2 = 'level-p2';
const placement = { lotId: PARKING_DEMO, levelId: LEVEL_P2 };
const FREE_LEVEL = { in_use: false, is_last_level: false, is_online: true };
const REMOVAL_LABELS = [
  'delete-level-spots-without-history',
  'retire-level-spots',
  'clear-level-entry-gates',
  'delete-level-aisles-without-history',
  'retire-level-aisles',
  'move-exit-lane',
  'delete-exit-lane',
  'delete-level-without-history',
];

function removeWith(scripted: ScriptedSql, operatorId = LAVOIE_OPERATOR) {
  return new PostgresLevelRemovalRepository(scripted.database()).removeLevel(operatorId, placement);
}

function lockedDemo(use: Readonly<Record<string, boolean>> | null = FREE_LEVEL): ScriptedSql {
  return new ScriptedSql().answer('lock-owned-lot', [{ id: PARKING_DEMO }]).answer('read-level-use', use === null ? [] : [use]);
}

describe('removing a level in Postgres', () => {
  it('checks P2 under the lot lock, takes its aisles and spots, moves the exit lane, retires P2 when retired aisles name it, then renumbers', async () => {
    const scripted = lockedDemo().answer('delete-level-without-history', []);

    expect(await removeWith(scripted)).toBe('WRITTEN');

    expect(scripted.labels()).toEqual(['limit-lock-wait', 'lock-owned-lot', 'read-level-use', ...REMOVAL_LABELS, 'retire-level', 'renumber-levels']);
    expect(scripted.statement('retire-level')?.text).toBe('update level set retired_at = now() where level.id = $1 and level.lot_id = $2 and level.retired_at is null');
  });

  it('deletes P2 outright when no aisle, retired or not, still points at it', async () => {
    const scripted = lockedDemo().answer('delete-level-without-history', [{ id: LEVEL_P2 }]);

    await removeWith(scripted);

    expect(scripted.count('retire-level')).toBe(0);
    expect(scripted.statement('delete-level-without-history')?.text).toMatch(/not exists \(select 1 from aisle where aisle\.level_id = level\.id and aisle\.lot_id = level\.lot_id\)/);
  });

  it('deletes spots and aisles without history and retires the others, never the exit lane', async () => {
    const scripted = lockedDemo();

    await removeWith(scripted);

    expect(scripted.statement('delete-level-spots-without-history')?.text).toMatch(/delete from spot using aisle\s+where aisle\.id = spot\.aisle_id and aisle\.lot_id = spot\.lot_id and aisle\.level_id = \$1 and aisle\.lot_id = \$2 and not exists \(select 1 from parking_session past/);
    expect(scripted.statement('retire-level-spots')?.text).toMatch(/update spot set retired_at = now\(\), state = 'OUT_OF_SERVICE'[\s\S]*aisle\.level_id = \$1 and aisle\.lot_id = \$2 and spot\.retired_at is null$/);
    expect(scripted.statement('delete-level-aisles-without-history')?.text).toMatch(/and not aisle\.is_exit_lane and not exists \(select 1 from spot where spot\.aisle_id = aisle\.id/);
    expect(scripted.statement('retire-level-aisles')?.text).toBe('update aisle set retired_at = now() where aisle.level_id = $1 and aisle.lot_id = $2 and not aisle.is_exit_lane and aisle.retired_at is null');
  });

  it('clears the entry gates opening onto an aisle of P2 before its aisles go', async () => {
    const scripted = lockedDemo();

    await removeWith(scripted);

    expect(scripted.statement('clear-level-entry-gates')?.text).toBe(
      'update gate set entry_aisle_id = null from aisle where gate.entry_aisle_id = aisle.id and gate.lot_id = aisle.lot_id and aisle.level_id = $1 and aisle.lot_id = $2',
    );
  });

  it('moves the exit lane to the first remaining live level, and deletes it only when none remains', async () => {
    const scripted = lockedDemo();

    await removeWith(scripted);

    const move = scripted.statement('move-exit-lane');
    expect(move?.text).toMatch(/where other\.lot_id = \$\d and other\.id <> \$\d and other\.retired_at is null\s+order by other\.display_order, other\.code limit 1/);
    expect(move?.text).toMatch(/where aisle\.level_id = \$\d and aisle\.lot_id = \$\d and aisle\.is_exit_lane$/);
    expect(scripted.statement('delete-exit-lane')?.text).toBe('delete from aisle where aisle.level_id = $1 and aisle.lot_id = $2 and aisle.is_exit_lane');
  });

  it('numbers the remaining live levels again from 1 in their order', async () => {
    const scripted = lockedDemo();

    await removeWith(scripted);

    const renumber = scripted.statement('renumber-levels');
    expect(renumber?.text).toMatch(/row_number\(\) over \(order by other\.display_order, other\.code\) as position\s+from level other where other\.lot_id = \$1 and other\.retired_at is null/);
    expect(renumber?.params).toEqual([PARKING_DEMO, PARKING_DEMO]);
  });

  it('reads a live level of the operator’s lot, in use when one of its live aisles is by decision 050’s rule', async () => {
    const scripted = lockedDemo();

    await removeWith(scripted);

    const read = scripted.statement('read-level-use');
    expect(read?.text).toMatch(/exists \(select 1 from aisle where aisle\.level_id = level\.id and aisle\.lot_id = level\.lot_id and aisle\.retired_at is null and \(exists \(select 1 from spot/);
    expect(read?.text).toMatch(/asked\.state = 'PARKED_UNCONFIRMED'/);
    expect(read?.text).toMatch(/not exists \(select 1 from level other where other\.lot_id = level\.lot_id and other\.id <> level\.id and other\.retired_at is null\) as is_last_level/);
    expect(read?.text).toMatch(/where level\.id = \$\d+ and level\.lot_id = \$\d+ and level\.retired_at is null and parking_lot\.operator_id = \$\d+$/);
  });

  it('refuses LEVEL_IN_USE and writes nothing while an aisle of P2 is in use', async () => {
    const scripted = lockedDemo({ ...FREE_LEVEL, in_use: true });

    expect(await removeWith(scripted)).toBe('LEVEL_IN_USE');

    expect(scripted.labels()).toEqual(['limit-lock-wait', 'lock-owned-lot', 'read-level-use']);
  });

  it('refuses ONLINE_LOT_KEEPS_A_LEVEL for the last level of an online lot, even while it is in use', async () => {
    const scripted = lockedDemo({ in_use: true, is_last_level: true, is_online: true });

    expect(await removeWith(scripted)).toBe('ONLINE_LOT_KEEPS_A_LEVEL');

    expect(scripted.labels()).toEqual(['limit-lock-wait', 'lock-owned-lot', 'read-level-use']);
  });

  it('removes the last level of an offline lot', async () => {
    const scripted = lockedDemo({ in_use: false, is_last_level: true, is_online: false });

    expect(await removeWith(scripted)).toBe('WRITTEN');
  });

  it('answers LEVEL_NOT_FOUND for a retired level or another lot’s level, and writes nothing', async () => {
    const scripted = lockedDemo(null);

    expect(await removeWith(scripted)).toBe('LEVEL_NOT_FOUND');

    expect(scripted.labels()).toEqual(['limit-lock-wait', 'lock-owned-lot', 'read-level-use']);
  });

  it('answers LOT_NOT_FOUND to another operator before reading the level', async () => {
    const scripted = new ScriptedSql();

    expect(await removeWith(scripted, 'operator-roy')).toBe('LOT_NOT_FOUND');

    expect(scripted.count('read-level-use')).toBe(0);
  });
});
