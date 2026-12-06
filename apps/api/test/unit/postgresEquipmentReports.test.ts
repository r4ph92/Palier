import { describe, expect, it } from 'vitest';
import { PostgresEquipmentReports } from '../../src/infrastructure/postgres/PostgresEquipmentReports.ts';
import { PostgresLotEquipmentReader } from '../../src/infrastructure/postgres/PostgresLotEquipmentReader.ts';
import { entreeDemo } from './fakes/gateFixtures.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const at = new Date('2026-11-13T19:05:00Z');
const KEY_HASH = 'entree-demo-key-hash';
const report = { lotId: entreeDemo.lotId, beaconMinor: 1, percent: 15, reportedAt: at };

describe('equipment reports in Postgres', () => {
  it("stamps only the reporting gate, inside its own lot", async () => {
    const scripted = new ScriptedSql();

    await new PostgresEquipmentReports(scripted.database()).recordHeartbeat(entreeDemo, at);

    const statement = scripted.statement('record-heartbeat');
    expect(statement?.text).toMatch(/update gate set last_heartbeat_at = \$1::timestamptz where id = \$2 and lot_id = \$3$/);
    expect(statement?.params).toEqual([at.toISOString(), entreeDemo.id, entreeDemo.lotId]);
  });

  it("writes the reading on the beacon with this minor in the gate's lot", async () => {
    const scripted = new ScriptedSql().answer('record-reported-battery', [{ id: 'aisle-a' }]);

    expect(await new PostgresEquipmentReports(scripted.database()).recordBeaconBattery(report)).toBe(true);
    const statement = scripted.statement('record-reported-battery');
    expect(statement?.text).toMatch(/where lot_id = \$3 and beacon_minor = \$4 and aisle\.retired_at is null\s+returning id/);
    expect(statement?.params).toEqual([15, at.toISOString(), entreeDemo.lotId, 1]);
  });

  it('answers false when no beacon of the lot has the minor', async () => {
    const scripted = new ScriptedSql().answer('record-reported-battery', []);

    expect(await new PostgresEquipmentReports(scripted.database()).recordBeaconBattery(report)).toBe(false);
  });

  it('stamps the test passage only on the gate heard since the window opened, in one statement', async () => {
    const heardSince = new Date('2026-11-13T19:03:00Z');
    const scripted = new ScriptedSql().answer('record-test-passage', [{ id: entreeDemo.id }]);

    expect(await new PostgresEquipmentReports(scripted.database()).recordTestPassage(entreeDemo, { at, heardSince, deviceKeyHash: KEY_HASH })).toBe(true);

    const statement = scripted.statement('record-test-passage');
    expect(statement?.text).toMatch(/where id = \$2 and lot_id = \$3 and last_heartbeat_at >= \$4::timestamptz\s+and exists/);
    expect(statement?.text).not.toMatch(/vehicle_count|parking_session|gate_passage/);
    expect(statement?.params).toEqual([at.toISOString(), entreeDemo.id, entreeDemo.lotId, heardSince.toISOString(), KEY_HASH]);
    expect(scripted.labels()).toEqual(['record-test-passage']);
  });

  it('stamps only while the key the controller used is still live, so a key revoked meanwhile cannot verify the gate', async () => {
    const scripted = new ScriptedSql().answer('record-test-passage', [{ id: entreeDemo.id }]);

    await new PostgresEquipmentReports(scripted.database()).recordTestPassage(entreeDemo, { at, heardSince: at, deviceKeyHash: KEY_HASH });

    expect(scripted.statement('record-test-passage')?.text).toMatch(
      /exists \(select 1 from gate_device_key where gate_device_key\.gate_id = gate\.id and gate_device_key\.key_hash = \$5 and gate_device_key\.revoked_at is null\)/,
    );
  });

  it('answers false when the gate was not heard in the window', async () => {
    const scripted = new ScriptedSql().answer('record-test-passage', []);

    expect(await new PostgresEquipmentReports(scripted.database()).recordTestPassage(entreeDemo, { at, heardSince: at, deviceKeyHash: KEY_HASH })).toBe(false);
  });
});

describe('reading the gates of a lot from Postgres', () => {
  const lotRow = { lot_name: 'Parking Démo' };

  it("reads only the operator's lot, entry gates first, without the QR secret or the endpoint", async () => {
    const scripted = new ScriptedSql().answer('read-lot-gates', [
      { ...lotRow, gate_id: 'entree', gate_name: 'Entrée Démo', gate_kind: 'ENTRY', last_heartbeat_at: '2026-11-13 19:05:00+00' },
      { ...lotRow, gate_id: 'sortie', gate_name: 'Sortie Démo', gate_kind: 'EXIT', last_heartbeat_at: null },
    ]);

    const gates = await new PostgresLotEquipmentReader(scripted.database()).readLotGates('operator-lavoie', entreeDemo.lotId);

    expect(gates).toEqual({
      lotName: 'Parking Démo',
      gates: [
        { id: 'entree', name: 'Entrée Démo', kind: 'ENTRY', lastHeartbeatAt: at },
        { id: 'sortie', name: 'Sortie Démo', kind: 'EXIT', lastHeartbeatAt: null },
      ],
    });
    const statement = scripted.statement('read-lot-gates');
    expect(statement?.text).toMatch(/where parking_lot\.id = \$1 and parking_lot\.operator_id = \$2\s+order by gate\.kind, gate\.name$/);
    expect(statement?.text).not.toMatch(/qr_secret|endpoint/);
    expect(statement?.params).toEqual([entreeDemo.lotId, 'operator-lavoie']);
  });

  it('reads a lot without gates as an empty list, and another operator\'s lot as absent', async () => {
    const withoutGates = new ScriptedSql().answer('read-lot-gates', [{ ...lotRow, gate_id: null, gate_name: null, gate_kind: null, last_heartbeat_at: null }]);
    const notOwned = new ScriptedSql().answer('read-lot-gates', []);

    expect(await new PostgresLotEquipmentReader(withoutGates.database()).readLotGates('operator-lavoie', entreeDemo.lotId)).toEqual({ lotName: 'Parking Démo', gates: [] });
    expect(await new PostgresLotEquipmentReader(notOwned.database()).readLotGates('operator-roy', entreeDemo.lotId)).toBeNull();
  });
});

describe('reading the average presence time of a lot from Postgres', () => {
  const since = new Date('2026-11-06T19:05:00Z');

  it('averages only the passages with an arming time closed since the window start, per gate of the operator lot', async () => {
    const scripted = new ScriptedSql().answer('read-gate-presence', [{ gate_id: 'sortie', average_seconds: 9 }]);

    await new PostgresLotEquipmentReader(scripted.database()).readGatePresence('operator-lavoie', entreeDemo.lotId, since);

    const statement = scripted.statement('read-gate-presence');
    expect(statement?.text).toMatch(/avg\(extract\(epoch from gate_passage\.closed_at - gate_passage\.armed_at\)\)::float8/);
    expect(statement?.text).toMatch(/gate_passage\.armed_at is not null and gate_passage\.closed_at >= \$3::timestamptz/);
    expect(statement?.text).toMatch(/group by gate\.id$/);
    expect(statement?.params).toEqual([entreeDemo.lotId, 'operator-lavoie', since.toISOString()]);
  });

  it('maps a row to seconds whether the driver returns a number or a string', async () => {
    const scripted = new ScriptedSql().answer('read-gate-presence', [
      { gate_id: 'entree', average_seconds: '9.5' },
      { gate_id: 'sortie', average_seconds: 9 },
    ]);

    const presence = await new PostgresLotEquipmentReader(scripted.database()).readGatePresence('operator-lavoie', entreeDemo.lotId, since);

    expect(presence).toEqual(new Map([['entree', 9.5], ['sortie', 9]]));
  });
});
