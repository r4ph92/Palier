import { describe, expect, it } from 'vitest';
import { PostgresLotMapRepository } from '../../src/infrastructure/postgres/PostgresLotMapRepository.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const ROY_OPERATOR = 'operator-roy';
const GARAGE_ROY_NORD = 'lot-roy-nord';
const LEVEL_P1 = 'level-p1';
const placement = { lotId: GARAGE_ROY_NORD, levelId: LEVEL_P1 };

function uniqueViolation(constraintName: string) {
  return { code: '23505', constraint_name: constraintName };
}

function repositoryOn(scripted: ScriptedSql) {
  return new PostgresLotMapRepository(scripted.database());
}

describe('renaming a level in Postgres', () => {
  it('locks the operator’s lot and renames P1 to N1 only on a level of that lot', async () => {
    const scripted = new ScriptedSql().answer('lock-owned-lot', [{ id: GARAGE_ROY_NORD }]).answer('rename-level', [{ id: LEVEL_P1 }]);

    expect(await repositoryOn(scripted).renameLevel(ROY_OPERATOR, placement, 'N1')).toBe('WRITTEN');

    expect(scripted.labels()).toEqual(['limit-lock-wait', 'lock-owned-lot', 'rename-level']);
    const update = scripted.statement('rename-level');
    expect(update?.text).toMatch(/where level\.id = \$2 and level\.lot_id = \$3 and level\.retired_at is null and parking_lot\.id = level\.lot_id and parking_lot\.operator_id = \$4/);
    expect(update?.params).toEqual(['N1', LEVEL_P1, GARAGE_ROY_NORD, ROY_OPERATOR]);
  });

  it('refuses another operator’s lot at the lock, a level of another lot, and a code the lot already has', async () => {
    const elsewhere = new ScriptedSql().answer('lock-owned-lot', [{ id: GARAGE_ROY_NORD }]).answer('rename-level', []);
    const taken = new ScriptedSql().answer('lock-owned-lot', [{ id: GARAGE_ROY_NORD }]).fail('rename-level', uniqueViolation('level_lot_id_code_unique'));
    const otherOperator = new ScriptedSql();

    expect(await repositoryOn(elsewhere).renameLevel(ROY_OPERATOR, placement, 'N1')).toBe('LEVEL_NOT_FOUND');
    expect(await repositoryOn(taken).renameLevel(ROY_OPERATOR, placement, 'P2')).toBe('LEVEL_CODE_TAKEN');
    expect(await repositoryOn(otherOperator).renameLevel('operator-lavoie', placement, 'N1')).toBe('LOT_NOT_FOUND');
    expect(otherOperator.count('rename-level')).toBe(0);
  });
});

describe('editing an aisle in Postgres', () => {
  const aislePlacement = { lotId: GARAGE_ROY_NORD, aisleId: 'aisle-a' };
  const edit = { code: 'A1', rectangle: { x: 0, y: 0, width: 120, height: 40 } };

  it('renames and redraws aisle A, never the exit lane, without touching its minor', async () => {
    const scripted = new ScriptedSql().answer('lock-owned-lot', [{ id: GARAGE_ROY_NORD }]).answer('edit-aisle', [{ id: 'aisle-a' }]);

    expect(await repositoryOn(scripted).editAisle(ROY_OPERATOR, aislePlacement, edit)).toBe('WRITTEN');

    expect(scripted.labels()).toEqual(['limit-lock-wait', 'lock-owned-lot', 'edit-aisle']);
    const update = scripted.statement('edit-aisle');
    expect(update?.text).not.toContain('beacon_minor');
    expect(update?.text).toMatch(/where aisle\.id = \$3 and aisle\.lot_id = \$4 and not aisle\.is_exit_lane and aisle\.retired_at is null\s+and parking_lot\.id = aisle\.lot_id and parking_lot\.operator_id = \$5/);
    expect(update?.params).toEqual(['A1', '{"x":0,"y":0,"width":120,"height":40}', 'aisle-a', GARAGE_ROY_NORD, ROY_OPERATOR]);
  });

  it('answers AISLE_NOT_FOUND when no aisle was written, and reads a taken code from the constraint', async () => {
    const missed = new ScriptedSql().answer('lock-owned-lot', [{ id: GARAGE_ROY_NORD }]).answer('edit-aisle', []);
    const taken = new ScriptedSql().answer('lock-owned-lot', [{ id: GARAGE_ROY_NORD }]).fail('edit-aisle', uniqueViolation('aisle_level_id_code_unique'));

    expect(await repositoryOn(missed).editAisle(ROY_OPERATOR, aislePlacement, edit)).toBe('AISLE_NOT_FOUND');
    expect(await repositoryOn(taken).editAisle(ROY_OPERATOR, aislePlacement, { ...edit, code: 'B' })).toBe('AISLE_CODE_TAKEN');
  });
});
