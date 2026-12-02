import { describe, expect, it } from 'vitest';
import { parsePricingPolicy } from '../../src/domain/pricing/PricingPolicy.ts';
import { PostgresLotSetupRepository } from '../../src/infrastructure/postgres/PostgresLotSetupRepository.ts';
import { DashboardRefusedError } from '../../src/domain/dashboard/DashboardRefusedError.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const ROY_OPERATOR = 'operator-roy';
const LOT = 'lot-roy-nord';
const garageRoyNord = { name: 'Garage Roy Nord', address: '8000, boulevard Saint-Laurent', latitude: 45.54, longitude: -73.62, capacity: 40 };
const royPricing = { incrementCents: 100, incrementMinutes: 20, dailyCapCents: 1800, holdQuota: 4 };
const createdRow = {
  id: LOT,
  name: 'Garage Roy Nord',
  is_online: false,
  address: '8000, boulevard Saint-Laurent',
  latitude: '45.540000',
  longitude: '-73.620000',
  capacity: 40,
  beacon_major: 4,
  pricing_policy: null,
  daily_cap_cents: null,
  hold_quota: 3,
};
const pricedRow = { ...createdRow, pricing_policy: { incrementCents: 100, incrementMinutes: 20 }, daily_cap_cents: 1800, hold_quota: 4 };
const seededRow = { ...createdRow, pricing_policy: { incrementCents: 75, incrementMinutes: 15 }, daily_cap_cents: 2500, hold_quota: 3 };
const pierreRoy = { userId: 'user-pierre', name: 'Pierre Roy' };
const royUpdate = { lotId: LOT, pricing: royPricing, changedBy: pierreRoy };
const NEW_VALUES = [100, 20, 1800, 4];

function repositoryOn(scripted: ScriptedSql) {
  return new PostgresLotSetupRepository(scripted.database());
}

describe('the Postgres lot setup repository', () => {
  it('inserts an offline lot for the operator, leaves the beacon major to its sequence and reads it back', async () => {
    const scripted = new ScriptedSql().answer('insert-lot', [createdRow]);

    const created = await repositoryOn(scripted).createLot(ROY_OPERATOR, garageRoyNord);

    const insert = scripted.statement('insert-lot');
    expect(insert?.text).toMatch(/\(operator_id, name, address, latitude, longitude, capacity, is_online\)/);
    expect(insert?.text).toMatch(/returning .*beacon_major/);
    expect(insert?.params).toEqual([ROY_OPERATOR, 'Garage Roy Nord', '8000, boulevard Saint-Laurent', 45.54, -73.62, 40]);
    expect(created).toEqual({ ...garageRoyNord, id: LOT, isOnline: false, beaconMajor: 4, pricing: null });
  });

  it('writes the policy, the cap and the quota in one update scoped by lot and operator, and nothing else', async () => {
    const scripted = new ScriptedSql().answer('lock-lot-pricing', [seededRow]).answer('update-lot-pricing', [pricedRow]);

    const updated = await repositoryOn(scripted).updateLotPricing(ROY_OPERATOR, royUpdate);

    const update = scripted.statement('update-lot-pricing');
    expect(scripted.labels()).toEqual(['lock-lot-pricing', 'update-lot-pricing', 'insert-pricing-change']);
    expect(update?.text).toMatch(/set pricing_policy = \$1::jsonb, daily_cap_cents = \$2, hold_quota = \$3\s+where id = \$4 and operator_id = \$5/);
    expect(update?.params).toEqual(['{"incrementCents":100,"incrementMinutes":20}', 1800, 4, LOT, ROY_OPERATOR]);
    expect(update?.text).not.toContain('parking_session');
    expect(updated?.pricing).toEqual(royPricing);
  });

  it('stores a policy that sessions entering afterwards read back as the saved pricing', async () => {
    const scripted = new ScriptedSql().answer('lock-lot-pricing', [createdRow]);

    await repositoryOn(scripted).updateLotPricing(ROY_OPERATOR, royUpdate);

    const storedPolicy: unknown = JSON.parse(String(scripted.statement('update-lot-pricing')?.params[0]));
    expect(parsePricingPolicy(storedPolicy, 1800)).toEqual({ incrementCents: 100, incrementMinutes: 20, dailyCapCents: 1800 });
  });

  it('answers null when the operator has no lot with this id', async () => {
    const scripted = new ScriptedSql().answer('lock-lot-pricing', []).answer('read-lot-details', []);
    const repository = repositoryOn(scripted);

    expect(await repository.updateLotPricing('operator-lavoie', royUpdate)).toBeNull();
    expect(await repository.findLotDetailsOfOperator('operator-lavoie', LOT)).toBeNull();
    expect(await repository.listPricingChangesOfOperator('operator-lavoie', LOT)).toBeNull();
    expect(scripted.statement('read-lot-details')?.params).toEqual([LOT, 'operator-lavoie']);
    expect(scripted.statement('read-pricing-changes')?.params).toEqual([LOT, 'operator-lavoie']);
    expect(scripted.labels()).not.toContain('insert-pricing-change');
  });

  it('reads a lot with no coordinates and no major as nulls, never as zeros', async () => {
    const scripted = new ScriptedSql().answer('read-lot-details', [{ ...pricedRow, latitude: null, longitude: null, beacon_major: null }]);

    const found = await repositoryOn(scripted).findLotDetailsOfOperator(ROY_OPERATOR, LOT);

    expect(found).toMatchObject({ latitude: null, longitude: null, beaconMajor: null, pricing: royPricing });
  });

  it('refuses with the named refusal when the beacon major sequence is spent, and rethrows any other failure', async () => {
    const spent = new ScriptedSql().fail('insert-lot', { code: '2200H' });
    const other = new ScriptedSql().fail('insert-lot', { code: '23502' });

    await expect(repositoryOn(spent).createLot(ROY_OPERATOR, garageRoyNord)).rejects.toMatchObject({ reason: 'BEACON_MAJORS_EXHAUSTED' });
    await expect(repositoryOn(other).createLot(ROY_OPERATOR, garageRoyNord)).rejects.not.toBeInstanceOf(DashboardRefusedError);
  });

  it('records Pierre, the previous values and the new ones in the transaction of the change', async () => {
    const scripted = new ScriptedSql().answer('lock-lot-pricing', [seededRow]).answer('update-lot-pricing', [pricedRow]);

    await repositoryOn(scripted).updateLotPricing(ROY_OPERATOR, royUpdate);

    const insert = scripted.statement('insert-pricing-change');
    expect(insert?.params).toEqual([LOT, 'user-pierre', 'Pierre Roy', 75, 15, 2500, 3, ...NEW_VALUES]);
    expect(new Set(scripted.statements.map(({ transactionNumber }) => transactionNumber))).toEqual(new Set([1]));
  });

  it('records no previous values for a lot priced for the first time', async () => {
    const scripted = new ScriptedSql().answer('lock-lot-pricing', [createdRow]).answer('update-lot-pricing', [pricedRow]);

    await repositoryOn(scripted).updateLotPricing(ROY_OPERATOR, royUpdate);

    expect(scripted.statement('insert-pricing-change')?.params).toEqual([LOT, 'user-pierre', 'Pierre Roy', null, null, null, null, ...NEW_VALUES]);
  });

  it('writes nothing when the values saved are the ones already in place', async () => {
    const scripted = new ScriptedSql().answer('lock-lot-pricing', [pricedRow]);

    const unchanged = await repositoryOn(scripted).updateLotPricing(ROY_OPERATOR, royUpdate);

    expect(scripted.labels()).toEqual(['lock-lot-pricing']);
    expect(unchanged?.pricing).toEqual(royPricing);
  });

  it('reads the history of an owned lot newest first, and an owned lot without history as an empty list', async () => {
    const change = { changed_at: new Date('2026-12-02T14:30:00Z'), changed_by_name: 'Pierre Roy', previous_increment_cents: null, previous_increment_minutes: null, previous_daily_cap_cents: null, previous_hold_quota: null, new_increment_cents: 100, new_increment_minutes: 20, new_daily_cap_cents: 1800, new_hold_quota: 4 };
    const noChange = { ...change, changed_at: null, changed_by_name: null };
    const scripted = new ScriptedSql().answer('read-pricing-changes', [change], [noChange]);
    const repository = repositoryOn(scripted);

    expect(await repository.listPricingChangesOfOperator(ROY_OPERATOR, LOT)).toEqual([{ changedAt: '2026-12-02T14:30:00.000Z', changedBy: 'Pierre Roy', previous: null, next: royPricing }]);
    expect(await repository.listPricingChangesOfOperator(ROY_OPERATOR, LOT)).toEqual([]);
    expect(scripted.statement('read-pricing-changes')?.text).toMatch(/where parking_lot\.id = \$1 and parking_lot\.operator_id = \$2\s+order by lot_pricing_change\.changed_at desc/);
  });
});
