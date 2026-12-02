import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { appUser } from './driverSchema.ts';
import { parkingLot } from './lotSchema.ts';

// One line per saved pricing change, written in the change's transaction (#152). The name is kept as it read then.
export const lotPricingChange = pgTable(
  'lot_pricing_change',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    lotId: uuid('lot_id')
      .notNull()
      .references(() => parkingLot.id),
    changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow(),
    changedByUserId: uuid('changed_by_user_id')
      .notNull()
      .references(() => appUser.id),
    changedByName: text('changed_by_name').notNull(),
    previousIncrementCents: integer('previous_increment_cents'),
    previousIncrementMinutes: integer('previous_increment_minutes'),
    previousDailyCapCents: integer('previous_daily_cap_cents'),
    previousHoldQuota: integer('previous_hold_quota'),
    newIncrementCents: integer('new_increment_cents').notNull(),
    newIncrementMinutes: integer('new_increment_minutes').notNull(),
    newDailyCapCents: integer('new_daily_cap_cents').notNull(),
    newHoldQuota: integer('new_hold_quota').notNull(),
  },
  (table) => [
    index('lot_pricing_change_lot_id_changed_at_index').on(table.lotId, table.changedAt),
    check(
      'lot_pricing_change_previous_complete',
      sql`num_nulls(${table.previousIncrementCents}, ${table.previousIncrementMinutes}, ${table.previousDailyCapCents}, ${table.previousHoldQuota}) in (0, 4)`,
    ),
  ],
);
