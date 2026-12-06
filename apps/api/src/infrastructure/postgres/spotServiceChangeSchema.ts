import { index, pgTable, timestamp, uuid, foreignKey } from 'drizzle-orm/pg-core';
import { appUser } from './driverSchema.ts';
import { parkingLot, spot, spotState } from './lotSchema.ts';

// One line per out-of-service or back-in-service change, written in the change's transaction (#182). Only the member's id is kept, never a name or an email.
export const spotServiceChange = pgTable(
  'spot_service_change',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    lotId: uuid('lot_id')
      .notNull()
      .references(() => parkingLot.id),
    spotId: uuid('spot_id').notNull(),
    changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow(),
    changedByUserId: uuid('changed_by_user_id')
      .notNull()
      .references(() => appUser.id),
    newState: spotState('new_state').notNull(),
  },
  (table) => [
    foreignKey({
      name: 'spot_service_change_spot_in_same_lot_fk',
      columns: [table.spotId, table.lotId],
      foreignColumns: [spot.id, spot.lotId],
    }),
    index('spot_service_change_spot_id_changed_at_index').on(table.spotId, table.changedAt),
  ],
);
