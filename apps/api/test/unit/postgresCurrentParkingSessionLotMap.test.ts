import { describe, expect, it } from 'vitest';
import { exitBeaconWindow } from '../../src/domain/exits/identifyByBeacon.ts';
import { PostgresCurrentParkingSessionQuery } from '../../src/infrastructure/postgres/PostgresCurrentParkingSessionQuery.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const NETWORK = { points: [{ latitude: 46.0146, longitude: -73.1483 }, { latitude: 46.0147, longitude: -73.1482 }], segments: [[0, 1]], entrancePoint: 0 };
const CORNERS = [{ latitude: 46.01462, longitude: -73.14826 }];

function sessionRowOn(driveNetwork: unknown) {
  return {
    id: 'session-1',
    state: 'ENTRY_CONFIRMED',
    entry_scan_at: '2026-12-13T14:00:00.000Z',
    pricing_increment_cents: 75,
    pricing_increment_minutes: 15,
    pricing_daily_cap_cents: 2500,
    parked_aisle_id: null,
    lot_name: 'Cégep de Sorel-Tracy',
    beacon_major: null,
    number: 'A-3',
    aisle_code: 'A',
    level_code: 'EXT',
    level_id: 'level-ext',
    drive_network: driveNetwork,
    entry_aisle_code: 'A',
    is_electric: false,
    has_accessible_permit: false,
    is_oversize: false,
  };
}

function readWith(sql: ScriptedSql) {
  return new PostgresCurrentParkingSessionQuery(sql.database(), exitBeaconWindow).findCurrentParkingSessionForUser('julie');
}

describe('PostgresCurrentParkingSessionQuery, the GPS map of an outdoor level (decision 064)', () => {
  it('reads the level’s drive network with the session, and the live spots of that level that have corners', async () => {
    const sql = new ScriptedSql()
      .answer('read-current-session', [sessionRowOn(NETWORK)])
      .answer('read-level-map-spots', [{ number: 'A-1', aisle_code: 'A', state: 'OCCUPIED', map_corners: CORNERS }]);

    const session = await readWith(sql);

    expect(session?.levelMap).toEqual({ driveNetwork: NETWORK, spots: [{ number: 'A-1', aisleCode: 'A', state: 'OCCUPIED', mapCorners: CORNERS }] });
    expect(sql.statement('read-current-session')?.text).toMatch(/aisle\.level_id, level\.drive_network,/);
    const spots = sql.statement('read-level-map-spots');
    expect(spots?.params).toEqual(['level-ext']);
    expect(spots?.text).toMatch(/where aisle\.level_id = \$1 and spot\.map_corners is not null and spot\.retired_at is null and aisle\.retired_at is null/);
    expect(spots?.text).toMatch(/order by aisle\.code, regexp_replace\(spot\.number/);
  });

  it('reads no spot for an indoor level, which has no drive network', async () => {
    const sql = new ScriptedSql().answer('read-current-session', [sessionRowOn(null)]);

    expect((await readWith(sql))?.levelMap).toEqual({ driveNetwork: null, spots: [] });
    expect(sql.count('read-level-map-spots')).toBe(0);
  });
});
