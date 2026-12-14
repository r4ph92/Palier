import { describe, expect, it } from 'vitest';
import { PostgresLotGateRepository } from '../../src/infrastructure/postgres/PostgresLotGateRepository.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const LAVOIE_OPERATOR = 'operator-lavoie';
const PARKING_DEMO = 'lot-demo';
const ENTREE_DEMO = 'gate-entree';
const AISLE_B = 'aisle-b';
const gatePlace = { lotId: PARKING_DEMO, gateId: ENTREE_DEMO };

function lockedDemo(kind: 'ENTRY' | 'EXIT' | null = 'ENTRY'): ScriptedSql {
  return new ScriptedSql().answer('lock-owned-lot', [{ id: PARKING_DEMO }]).answer('read-owned-gate-kind', kind === null ? [] : [{ kind }]);
}

function changeWith(scripted: ScriptedSql, aisleId: string | null) {
  return new PostgresLotGateRepository(scripted.database()).changeEntryAisle(LAVOIE_OPERATOR, gatePlace, aisleId);
}

describe('the aisle an entry gate opens onto, in Postgres', () => {
  it('sets aisle B under the lot lock, only when B is a live parking aisle of the gate’s lot', async () => {
    const scripted = lockedDemo().answer('change-entry-aisle', [{ id: ENTREE_DEMO }]);

    expect(await changeWith(scripted, AISLE_B)).toEqual({ kind: 'written', gateId: ENTREE_DEMO });

    expect(scripted.labels()).toEqual(['limit-lock-wait', 'lock-owned-lot', 'read-owned-gate-kind', 'change-entry-aisle']);
    const change = scripted.statement('change-entry-aisle');
    expect(change?.text).toBe(
      'update gate set entry_aisle_id = $1 where gate.id = $2 and gate.lot_id = $3 and exists (select 1 from aisle where aisle.id = $4 and aisle.lot_id = gate.lot_id and not aisle.is_exit_lane and aisle.retired_at is null) returning gate.id',
    );
    expect(change?.params).toEqual([AISLE_B, ENTREE_DEMO, PARKING_DEMO, AISLE_B]);
  });

  it('clears the aisle with null, without looking for one', async () => {
    const scripted = lockedDemo().answer('change-entry-aisle', [{ id: ENTREE_DEMO }]);

    expect(await changeWith(scripted, null)).toEqual({ kind: 'written', gateId: ENTREE_DEMO });

    expect(scripted.statement('change-entry-aisle')?.text).toBe('update gate set entry_aisle_id = $1 where gate.id = $2 and gate.lot_id = $3 returning gate.id');
  });

  it('answers AISLE_NOT_FOUND when no row changed: the exit lane, a retired aisle or another lot’s aisle', async () => {
    const scripted = lockedDemo().answer('change-entry-aisle', []);

    expect(await changeWith(scripted, AISLE_B)).toEqual({ kind: 'refused', reason: 'AISLE_NOT_FOUND' });
  });

  it('refuses the exit gate, and a gate of another lot, before writing anything', async () => {
    const exitGate = lockedDemo('EXIT');
    const otherLotGate = lockedDemo(null);

    expect(await changeWith(exitGate, AISLE_B)).toEqual({ kind: 'refused', reason: 'GATE_ENTRY_AISLE_ON_EXIT' });
    expect(await changeWith(otherLotGate, AISLE_B)).toEqual({ kind: 'refused', reason: 'GATE_NOT_FOUND' });
    expect(exitGate.count('change-entry-aisle') + otherLotGate.count('change-entry-aisle')).toBe(0);
  });

  it('answers LOT_NOT_FOUND to another operator before reading the gate', async () => {
    const scripted = new ScriptedSql();

    expect(await changeWith(scripted, AISLE_B)).toEqual({ kind: 'refused', reason: 'LOT_NOT_FOUND' });
    expect(scripted.count('read-owned-gate-kind')).toBe(0);
  });

  it('reads each gate’s entry aisle back with its settings', async () => {
    const scripted = new ScriptedSql().answer('read-gate-settings', [
      { lot_name: 'Parking Démo', gate_id: ENTREE_DEMO, gate_name: 'Entrée Démo', gate_kind: 'ENTRY', integration_kind: 'SIMULATED', endpoint: null, has_loops: true, exit_id_kind: 'NONE', entry_aisle_id: AISLE_B },
    ]);

    const lotGates = await new PostgresLotGateRepository(scripted.database()).readLotGates(LAVOIE_OPERATOR, PARKING_DEMO);

    expect(lotGates?.gates[0]?.entryAisleId).toBe(AISLE_B);
    expect(scripted.statement('read-gate-settings')?.text).toMatch(/gate\.exit_id_kind, gate\.entry_aisle_id\s+from parking_lot/);
  });
});
