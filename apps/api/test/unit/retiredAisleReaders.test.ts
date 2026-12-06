import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { exitBeaconWindow } from '../../src/domain/exits/identifyByBeacon.ts';
import { changeAisleMinorStatement } from '../../src/infrastructure/postgres/aisleMinorStatements.ts';
import { recordReportedBatteryStatement } from '../../src/infrastructure/postgres/equipmentStatements.ts';
import { readLotMapStatement } from '../../src/infrastructure/postgres/lotMapStatements.ts';
import { PostgresCurrentParkingSessionQuery } from '../../src/infrastructure/postgres/PostgresCurrentParkingSessionQuery.ts';
import { PostgresLevelOccupancyReader } from '../../src/infrastructure/postgres/PostgresLevelOccupancyReader.ts';
import { readFreeSpots } from '../../src/infrastructure/postgres/spotClaim.ts';
import { readWalkFacts } from '../../src/infrastructure/postgres/wrongAisleWalk.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const PARKING_DEMO = 'lot-demo';
const LAVOIE_OPERATOR = 'operator-lavoie';
const dialect = new PgDialect();

function textOf(statement: SQL): string {
  return dialect.sqlToQuery(statement).sql;
}

// A removed aisle that past visits name stays as a row with retired_at set (decision 050); no reader of the live lot may see it.
describe('every aisle reader skips a retired aisle', () => {
  it('the map, which the plan, the aisle list and the beacon table read', () => {
    expect(textOf(readLotMapStatement({ operatorId: LAVOIE_OPERATOR, lotId: PARKING_DEMO }))).toMatch(/left join aisle on aisle\.level_id = level\.id and aisle\.retired_at is null/);
  });

  it('a battery reported by minor, which a new aisle may now answer', () => {
    const report = { lotId: PARKING_DEMO, beaconMinor: 2, percent: 80, reportedAt: new Date('2026-12-06T12:00:00Z') };

    expect(textOf(recordReportedBatteryStatement(report))).toMatch(/where lot_id = \$\d and beacon_minor = \$\d and aisle\.retired_at is null/);
  });

  it('the minor change route', () => {
    const statement = changeAisleMinorStatement(LAVOIE_OPERATOR, { lotId: PARKING_DEMO, aisleId: 'aisle-b' }, 9);

    expect(textOf(statement)).toMatch(/aisle\.is_exit_lane = false and aisle\.retired_at is null/);
  });

  it('allocation, which only claims spots of live aisles', async () => {
    const scripted = new ScriptedSql();

    await readFreeSpots(scripted.database(), PARKING_DEMO);

    expect(scripted.statement('read-free-spots')?.text).toMatch(/join aisle a on a\.id = s\.aisle_id and a\.retired_at is null/);
  });

  it('the wrong-aisle check, which never takes a retired aisle’s old minor for the detected aisle', async () => {
    const scripted = new ScriptedSql();

    await readWalkFacts(scripted.database(), { sessionId: 'session-1', driverId: 'julie', detectedAt: new Date(), detectedAisleMinor: 2 });

    expect(scripted.statement('read-walk-facts')?.text).toMatch(/left join aisle detected on [^\n]*and detected\.is_exit_lane = false and detected\.retired_at is null/);
  });

  it('the occupancy by level', async () => {
    const scripted = new ScriptedSql();

    await new PostgresLevelOccupancyReader(scripted.database()).readLevelOccupancy(LAVOIE_OPERATOR, PARKING_DEMO);

    expect(scripted.statement('read-level-occupancy')?.text).toMatch(/left join aisle on aisle\.level_id = level\.id and aisle\.retired_at is null/);
  });

  it('the aisles and minors the driver’s app ranges for on its level', async () => {
    const session = { id: 'session-1', state: 'ENTRY_CONFIRMED', entry_scan_at: '2026-12-06T12:00:00.000Z', pricing_increment_cents: 75, pricing_increment_minutes: 15, pricing_daily_cap_cents: 2500 };
    const place = { parked_aisle_id: null, lot_name: 'Parking Démo', beacon_major: 1, number: 'A-1', aisle_code: 'A', level_code: 'P1', level_id: 'level-p1' };
    const scripted = new ScriptedSql().answer('read-current-session', [{ ...session, ...place, is_electric: false, has_accessible_permit: false, is_oversize: false }]);

    await new PostgresCurrentParkingSessionQuery(scripted.database(), exitBeaconWindow).findCurrentParkingSessionForUser('julie');

    expect(scripted.statement('read-level-aisles')?.text).toMatch(/where level_id = \$1 and is_exit_lane = false and aisle\.retired_at is null/);
  });
});
