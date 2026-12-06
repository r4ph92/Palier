import { describe, expect, it } from 'vitest';
import { ASSIGNED_TO_ENTRY, claimFirstFittingSpot, heldSince } from '../../src/infrastructure/postgres/spotClaim.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const LOT_ID = 'lot-demo';
const STANDARD_CAR = { isElectric: false, hasAccessiblePermit: false, isOversize: false };
const SPOT_NUMBERS = ['A-1', 'A-2', 'A-3', 'A-4', 'A-5', 'A-6'];

const freeSpotRows = SPOT_NUMBERS.map((number, index) => ({
  id: `spot-${number}`,
  number,
  level_order: 1,
  aisle_code: 'A',
  distance_to_exit: index + 1,
  needs_check: false,
  is_ev: false,
  is_accessible: false,
  is_oversize: false,
}));

function claimedRow(number: string) {
  return { id: `spot-${number}`, number, aisle_code: 'A', level_code: 'P1' };
}

function claimedSpotIds(scripted: ScriptedSql): unknown[] {
  return scripted.statements.filter(({ label }) => label === 'claim-spot').map(({ params }) => params[0]);
}

describe('claiming the first free spot under the lot lock', () => {
  it('moves past four spots another writer holds and claims the fifth', async () => {
    const scripted = new ScriptedSql().answer('read-free-spots', freeSpotRows).answer('claim-spot', [], [], [], [], [claimedRow('A-5')]);

    const assigned = await claimFirstFittingSpot(scripted.executor(), { lotId: LOT_ID, needs: STANDARD_CAR, target: ASSIGNED_TO_ENTRY });

    expect(assigned).toEqual(claimedRow('A-5'));
    expect(claimedSpotIds(scripted)).toEqual(['spot-A-1', 'spot-A-2', 'spot-A-3', 'spot-A-4', 'spot-A-5']);
  });

  it('tries every free spot once and answers undefined when all of them are lost', async () => {
    const scripted = new ScriptedSql().answer('read-free-spots', freeSpotRows);

    const assigned = await claimFirstFittingSpot(scripted.executor(), { lotId: LOT_ID, needs: STANDARD_CAR, target: ASSIGNED_TO_ENTRY });

    expect(assigned).toBeUndefined();
    expect(claimedSpotIds(scripted)).toEqual(SPOT_NUMBERS.map((number) => `spot-${number}`));
  });

  it('reads the free spots once, however many claims it loses', async () => {
    const scripted = new ScriptedSql().answer('read-free-spots', freeSpotRows).answer('claim-spot', [], [], [], [claimedRow('A-4')]);

    await claimFirstFittingSpot(scripted.executor(), { lotId: LOT_ID, needs: STANDARD_CAR, target: ASSIGNED_TO_ENTRY });

    expect(scripted.count('read-free-spots')).toBe(1);
  });

  it('claims nothing in a lot without a free spot', async () => {
    const scripted = new ScriptedSql();

    expect(await claimFirstFittingSpot(scripted.executor(), { lotId: LOT_ID, needs: STANDARD_CAR, target: ASSIGNED_TO_ENTRY })).toBeUndefined();
    expect(scripted.labels()).toEqual(['read-free-spots']);
  });

  it('assigns the spot to an entry at the database clock', async () => {
    const scripted = new ScriptedSql().answer('read-free-spots', freeSpotRows).answer('claim-spot', [claimedRow('A-1')]);

    await claimFirstFittingSpot(scripted.executor(), { lotId: LOT_ID, needs: STANDARD_CAR, target: ASSIGNED_TO_ENTRY });

    expect(scripted.statements.find(({ label }) => label === 'claim-spot')?.params).toEqual(['spot-A-1', 'ASSIGNED']);
  });

  it('holds the spot at the instant of the hold request, never the database clock', async () => {
    const scripted = new ScriptedSql().answer('read-free-spots', freeSpotRows).answer('claim-spot', [claimedRow('A-1')]);

    await claimFirstFittingSpot(scripted.executor(), { lotId: LOT_ID, needs: STANDARD_CAR, target: heldSince(new Date('2026-11-04T19:02:00Z')) });

    expect(scripted.statements.find(({ label }) => label === 'claim-spot')?.params).toEqual(['spot-A-1', 'HELD', '2026-11-04T19:02:00.000Z']);
  });

  it('keeps the entry and hold read free of the check on spots an active session holds as assigned or confirmed', async () => {
    const scripted = new ScriptedSql().answer('read-free-spots', freeSpotRows).answer('claim-spot', [claimedRow('A-1')]);

    await claimFirstFittingSpot(scripted.executor(), { lotId: LOT_ID, needs: STANDARD_CAR, target: ASSIGNED_TO_ENTRY });

    expect(scripted.statement('read-free-spots')?.text).not.toMatch(/holder/);
  });

  it('never hands an entry or a hold a spot an open session reported taken, even set AVAILABLE again by an operator (#180)', async () => {
    const scripted = new ScriptedSql();

    await claimFirstFittingSpot(scripted.executor(), { lotId: LOT_ID, needs: STANDARD_CAR, target: ASSIGNED_TO_ENTRY });

    expect(scripted.statement('read-free-spots')?.text).toMatch(
      /s\.state = 'AVAILABLE' and s\.retired_at is null and not exists \(select 1 from parking_session_reported_spot reported join parking_session reporter on reporter\.id = reported\.session_id where reported\.spot_id = s\.id and reported\.lot_id = s\.lot_id and reporter\.state in \(/,
    );
  });

  it('hands the spot out again once the reporting session has left: only an active reporter keeps it (#180)', async () => {
    const scripted = new ScriptedSql();

    await claimFirstFittingSpot(scripted.executor(), { lotId: LOT_ID, needs: STANDARD_CAR, target: ASSIGNED_TO_ENTRY });

    const text = scripted.statement('read-free-spots')?.text ?? '';
    expect(text).toMatch(/reporter\.state in \('CREATED', 'ENTRY_CONFIRMED', 'PARKED_PRESUMED', 'PARKED_UNCONFIRMED', 'PARKED_CONFIRMED'\)\)/);
    expect(text).not.toMatch(/EXITED|CLOSED|CANCELLED/);
  });
});
