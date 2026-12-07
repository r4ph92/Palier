import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import {
  insertAisleStatement,
  insertExitLaneStatement,
  insertLevelStatement,
  readLevelIdsStatement,
  readLotMapStatement,
  renameLevelStatement,
  reorderLevelsStatement,
} from '../../src/infrastructure/postgres/lotMapStatements.ts';
import { PostgresLevelOccupancyReader } from '../../src/infrastructure/postgres/PostgresLevelOccupancyReader.ts';
import { readFreeSpots } from '../../src/infrastructure/postgres/spotClaim.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const PARKING_DEMO = 'lot-demo';
const LAVOIE_OPERATOR = 'operator-lavoie';
const lot = { operatorId: LAVOIE_OPERATOR, lotId: PARKING_DEMO };
const levelP2 = { lotId: PARKING_DEMO, levelId: 'level-p2' };
const dialect = new PgDialect();

function textOf(statement: SQL): string {
  return dialect.sqlToQuery(statement).sql;
}

// A removed level that retired aisles still point at stays as a row with retired_at set (decision 053); no reader of the live lot may see it.
// Its aisles are retired with it, so the aisle readers of decision 050 already skip them and their spots.
describe('every level reader skips a retired level', () => {
  it('the map, which the level list, the plan and the beacon table read', () => {
    expect(textOf(readLotMapStatement(lot))).toMatch(/left join level on level\.lot_id = parking_lot\.id and level\.retired_at is null/);
  });

  it('adding a level, which counts and orders only live levels', () => {
    expect(textOf(insertLevelStatement(lot, 'P3'))).toMatch(/left join level on level\.lot_id = parking_lot\.id and level\.retired_at is null/);
  });

  it('the exit lane of a new level, never put on a retired one', () => {
    expect(textOf(insertExitLaneStatement(LAVOIE_OPERATOR, 'level-p1'))).toMatch(/where level\.id = \$\d+ and level\.retired_at is null/);
  });

  it('the order the reorder route compares and writes', () => {
    expect(textOf(readLevelIdsStatement(lot))).toMatch(/level\.lot_id = \$\d+ and level\.retired_at is null/);
    expect(textOf(reorderLevelsStatement(lot, ['level-p1']))).toMatch(/level\.lot_id = \$\d+ and level\.retired_at is null/);
  });

  it('renaming a level and adding an aisle to it', () => {
    expect(textOf(renameLevelStatement(LAVOIE_OPERATOR, levelP2, 'P3'))).toMatch(/level\.lot_id = \$\d+ and level\.retired_at is null/);
    const aisle = { code: 'C', beaconMinor: 3, rectangle: { x: 0, y: 0, width: 100, height: 40 } };
    expect(textOf(insertAisleStatement(LAVOIE_OPERATOR, levelP2, aisle))).toMatch(/level\.lot_id = \$\d+ and level\.retired_at is null/);
  });

  it('the occupancy by level', async () => {
    const scripted = new ScriptedSql();

    await new PostgresLevelOccupancyReader(scripted.database()).readLevelOccupancy(LAVOIE_OPERATOR, PARKING_DEMO);

    expect(scripted.statement('read-level-occupancy')?.text).toMatch(/left join level on level\.lot_id = parking_lot\.id and level\.retired_at is null/);
  });

  it('allocation, whose level order comes from live levels only', async () => {
    const scripted = new ScriptedSql();

    await readFreeSpots(scripted.database(), PARKING_DEMO);

    expect(scripted.statement('read-free-spots')?.text).toMatch(/join level l on l\.id = a\.level_id and l\.retired_at is null/);
  });
});
