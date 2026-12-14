import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, integer, pgEnum, pgTable, text, timestamp, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { GATE_KINDS } from '@palier/shared-types/gates';
import { aisle, parkingLot } from './lotSchema.ts';
import { sameLotForeignKey } from './sameLotForeignKey.ts';

export const gateKind = pgEnum('gate_kind', GATE_KINDS);
export const gateIntegrationKind = pgEnum('gate_integration_kind', ['DRY_CONTACT', 'ACCESS_CONTROL_API', 'SIMULATED']);
export const exitIdKind = pgEnum('exit_id_kind', ['ANPR', 'RFID', 'NONE']);

export const gate = pgTable(
  'gate',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    lotId: uuid('lot_id')
      .notNull()
      .references(() => parkingLot.id),
    name: text('name').notNull(),
    kind: gateKind('kind').notNull(),
    integrationKind: gateIntegrationKind('integration_kind').notNull(),
    endpoint: text('endpoint'),
    hasLoops: boolean('has_loops').notNull().default(false),
    exitIdKind: exitIdKind('exit_id_kind').notNull().default('NONE'),
    qrSecret: text('qr_secret'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    // Stamped by the server clock on each heartbeat; null until the controller first beats.
    lastHeartbeatAt: timestamp('last_heartbeat_at', { withTimezone: true }),
    // The sequence of this gate's last command: raised in the command's own insert, so its row lock orders the commands by commit (docs/decisions/048).
    lastCommandSequence: integer('last_command_sequence').notNull().default(0),
    // The parking aisle the entry opens onto, where the driver's guide starts until a beacon is heard (decision 063).
    entryAisleId: uuid('entry_aisle_id'),
  },
  (table) => [
    unique('gate_lot_id_name_unique').on(table.lotId, table.name),
    unique('gate_id_lot_id_unique').on(table.id, table.lotId),
    sameLotForeignKey('gate_entry_aisle_in_same_lot_fk', [table.entryAisleId, table.lotId], aisle),
    check('gate_entry_aisle_on_entry_gate_only', sql`${table.kind} = 'ENTRY' or ${table.entryAisleId} is null`),
  ],
);

export const gateDeviceKey = pgTable(
  'gate_device_key',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gateId: uuid('gate_id')
      .notNull()
      .references(() => gate.id),
    keyHash: text('key_hash').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => [index('gate_device_key_gate_id_index').on(table.gateId)],
);

export const gatePassage = pgTable(
  'gate_passage',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gateId: uuid('gate_id').notNull(),
    lotId: uuid('lot_id').notNull(),
    closedAt: timestamp('closed_at', { withTimezone: true }).notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
    replayId: uuid('replay_id'),
    armedAt: timestamp('armed_at', { withTimezone: true }),
  },
  (table) => [
    foreignKey({
      name: 'gate_passage_gate_in_same_lot_fk',
      columns: [table.gateId, table.lotId],
      foreignColumns: [gate.id, gate.lotId],
    }),
    index('gate_passage_gate_id_recorded_at_index').on(table.gateId, table.recordedAt),
    uniqueIndex('gate_passage_gate_id_replay_id_unique').on(table.gateId, table.replayId),
    check('gate_passage_armed_before_closed', sql`${table.armedAt} is null or ${table.armedAt} <= ${table.closedAt}`),
    index('gate_passage_presence_index').on(table.gateId, table.closedAt).where(sql`${table.armedAt} is not null`),
  ],
);
