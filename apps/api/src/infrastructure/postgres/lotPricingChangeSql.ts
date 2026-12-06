import { sql, type SQL } from 'drizzle-orm';
import type { LotPricingChange, LotPricingSettings } from '@palier/shared-types/lotPricing';
import type { LotPricingUpdate } from '../../domain/dashboard/LotSetupRepository.ts';

// A row of the left join below: the change columns are null for an owned lot that has no change yet.
export interface LotPricingChangeRow extends Record<string, unknown> {
  readonly changed_at: string | Date | null;
  readonly changed_by_name: string | null;
  readonly previous_increment_cents: number | null;
  readonly previous_increment_minutes: number | null;
  readonly previous_daily_cap_cents: number | null;
  readonly previous_hold_quota: number | null;
  readonly new_increment_cents: number;
  readonly new_increment_minutes: number;
  readonly new_daily_cap_cents: number;
  readonly new_hold_quota: number;
}

export function insertPricingChange(previous: LotPricingSettings | null, { lotId, pricing, changedBy }: LotPricingUpdate): SQL {
  return sql`
    insert into lot_pricing_change (lot_id, changed_by_user_id, changed_by_name,
      previous_increment_cents, previous_increment_minutes, previous_daily_cap_cents, previous_hold_quota,
      new_increment_cents, new_increment_minutes, new_daily_cap_cents, new_hold_quota)
    values (${lotId}, ${changedBy.userId}, ${changedBy.name},
      ${previous?.incrementCents ?? null}, ${previous?.incrementMinutes ?? null}, ${previous?.dailyCapCents ?? null}, ${previous?.holdQuota ?? null},
      ${pricing.incrementCents}, ${pricing.incrementMinutes}, ${pricing.dailyCapCents}, ${pricing.holdQuota})`;
}

// The lot is the left side, so no row means the operator has no such lot and a row of nulls means a lot without history.
export function selectPricingChanges(operatorId: string, lotId: string): SQL {
  return sql`
    select lot_pricing_change.changed_at, lot_pricing_change.changed_by_name,
      lot_pricing_change.previous_increment_cents, lot_pricing_change.previous_increment_minutes,
      lot_pricing_change.previous_daily_cap_cents, lot_pricing_change.previous_hold_quota,
      lot_pricing_change.new_increment_cents, lot_pricing_change.new_increment_minutes,
      lot_pricing_change.new_daily_cap_cents, lot_pricing_change.new_hold_quota
    from parking_lot
    left join lot_pricing_change on lot_pricing_change.lot_id = parking_lot.id
    where parking_lot.id = ${lotId} and parking_lot.operator_id = ${operatorId}
    order by lot_pricing_change.changed_at desc`;
}

export function pricingChangesOf(rows: readonly LotPricingChangeRow[]): readonly LotPricingChange[] | null {
  if (rows.length === 0) {
    return null;
  }
  return rows.flatMap((row) => (row.changed_at === null || row.changed_by_name === null ? [] : [pricingChangeOf(row, row.changed_at, row.changed_by_name)]));
}

function pricingChangeOf(row: LotPricingChangeRow, changedAt: string | Date, changedBy: string): LotPricingChange {
  return {
    changedAt: new Date(changedAt).toISOString(),
    changedBy,
    previous: previousPricingOf(row),
    next: { incrementCents: row.new_increment_cents, incrementMinutes: row.new_increment_minutes, dailyCapCents: row.new_daily_cap_cents, holdQuota: row.new_hold_quota },
  };
}

// The table's check keeps the four previous values null together.
function previousPricingOf(row: LotPricingChangeRow): LotPricingSettings | null {
  const { previous_increment_cents: incrementCents, previous_increment_minutes: incrementMinutes, previous_daily_cap_cents: dailyCapCents, previous_hold_quota: holdQuota } = row;
  if (incrementCents === null || incrementMinutes === null || dailyCapCents === null || holdQuota === null) {
    return null;
  }
  return { incrementCents, incrementMinutes, dailyCapCents, holdQuota };
}
