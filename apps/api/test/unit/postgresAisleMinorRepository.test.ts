import { describe, expect, it } from 'vitest';
import { PostgresAisleMinorRepository } from '../../src/infrastructure/postgres/PostgresAisleMinorRepository.ts';
import { AISLE_MINOR_UNIQUE } from '../../src/infrastructure/postgres/lotSchema.ts';
import { LOCK_NOT_AVAILABLE, ScriptedSql } from './fakes/scriptedSql.ts';

const DEMO_OPERATOR = 'operator-demo';
const placement = { lotId: 'lot-demo', aisleId: 'aisle-a' };
const ownedLot = [{ id: 'lot-demo' }];

function change(scripted: ScriptedSql, beaconMinor = 7) {
  return new PostgresAisleMinorRepository(scripted.database()).changeAisleMinor(DEMO_OPERATOR, placement, beaconMinor);
}

describe('changing an aisle beacon minor in Postgres', () => {
  it('checks for a vehicle on its way under the lot lock, then changes the minor of the aisle, never of the exit lane', async () => {
    const scripted = new ScriptedSql().answer('lock-owned-lot', ownedLot).answer('change-aisle-minor', [{ id: 'aisle-a' }]);

    expect(await change(scripted)).toBe('WRITTEN');

    expect(scripted.labels()).toEqual(['limit-lock-wait', 'lock-owned-lot', 'read-entering-vehicle', 'change-aisle-minor']);
    expect(new Set(scripted.transactionsOf('change-aisle-minor'))).toEqual(new Set(scripted.transactionsOf('lock-owned-lot')));
    const entering = scripted.statement('read-entering-vehicle');
    expect(entering?.text).toMatch(/where lot_id = \$1 and state in \(\$2, \$3\)/);
    expect(entering?.params).toEqual(['lot-demo', 'CREATED', 'ENTRY_CONFIRMED']);
    const changed = scripted.statement('change-aisle-minor');
    expect(changed?.text).toMatch(/aisle\.is_exit_lane = false[\s\S]*parking_lot\.operator_id = \$\d/);
    expect(changed?.params).toEqual([7, 'aisle-a', 'lot-demo', DEMO_OPERATOR]);
  });

  it('refuses with VEHICLE_ENTERING and changes nothing while a driver has not parked yet', async () => {
    const scripted = new ScriptedSql().answer('lock-owned-lot', ownedLot).answer('read-entering-vehicle', [{ entering: 1 }]);

    expect(await change(scripted)).toBe('VEHICLE_ENTERING');
    expect(scripted.count('change-aisle-minor')).toBe(0);
  });

  it('answers AISLE_NOT_FOUND when no aisle of the lot changed, the exit lane included', async () => {
    const scripted = new ScriptedSql().answer('lock-owned-lot', ownedLot).answer('change-aisle-minor', []);

    expect(await change(scripted)).toBe('AISLE_NOT_FOUND');
  });

  it("answers LOT_NOT_FOUND for another operator's lot before reading any of its sessions", async () => {
    const scripted = new ScriptedSql().answer('lock-owned-lot', []);

    expect(await change(scripted)).toBe('LOT_NOT_FOUND');
    expect(scripted.count('read-entering-vehicle')).toBe(0);
  });

  it('answers AISLE_MINOR_TAKEN when the unique minor per lot refuses the change', async () => {
    const scripted = new ScriptedSql().answer('lock-owned-lot', ownedLot).fail('change-aisle-minor', { code: '23505', constraint_name: AISLE_MINOR_UNIQUE });

    expect(await change(scripted, 2)).toBe('AISLE_MINOR_TAKEN');
  });

  it('answers LOT_BUSY when the lot lock wait runs out, and lets any other failure through', async () => {
    const busy = new ScriptedSql().fail('lock-owned-lot', LOCK_NOT_AVAILABLE);
    const broken = new ScriptedSql().answer('lock-owned-lot', ownedLot).fail('change-aisle-minor', { code: '23502' });

    expect(await change(busy)).toBe('LOT_BUSY');
    await expect(change(broken)).rejects.toThrow();
  });
});
