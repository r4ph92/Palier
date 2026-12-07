import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  type AnyPgColumn,
  type ExtraConfigColumn,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { ENTRY_SESSION_STATES } from '@palier/shared-types/entries';
import { PRESUMPTION_EVIDENCES } from '../../domain/parkingSessions/PresumptionEvidence.ts';
import { stateChecks } from './sessionStateChecks.ts';
import { ACTIVE_SESSION } from './activeSessionStates.ts';
import { appUser, vehicle } from './driverSchema.ts';
import { gate } from './gateSchema.ts';
import { aisle, parkingLot, spot } from './lotSchema.ts';
import { spotHold } from './spotHoldSchema.ts';

interface SameLotTarget {
  readonly id: AnyPgColumn;
  readonly lotId: AnyPgColumn;
}

// The referenced row must belong to the session's own lot, which a plain foreign key on the id alone would not check.
export function sameLotForeignKey(name: string, columns: [AnyPgColumn, AnyPgColumn], target: SameLotTarget) {
  return foreignKey({ name, columns, foreignColumns: [target.id, target.lotId] });
}

export const parkingSessionState = pgEnum('parking_session_state', ENTRY_SESSION_STATES);
// How the vehicle was identified at the exit: the tap in the app, the gate's plate or transponder reader, or the exit beacon seen by
// the app together with a vehicle at the gate (docs/03, sequence C). STAFF: an operator closed a stale session at its last known proof (decision 043).
export const exitIdentification = pgEnum('exit_identification', ['APP', 'PLATE', 'TRANSPONDER', 'BEACON', 'STAFF']);
export const parkingSessionPresumption = pgEnum('parking_session_presumption', PRESUMPTION_EVIDENCES);
export const gateCommandKind = pgEnum('gate_command_kind', ['OPEN']);
// ACCOUNT: a driver of the app; WEB: a visitor who paid on the entry page, without an account (Q44, decision 054).
export const sessionIdentityKind = pgEnum('session_identity_kind', ['ACCOUNT', 'WEB']);

interface SpotColumns {
  readonly assignedSpotId: AnyPgColumn;
  readonly confirmedSpotId: AnyPgColumn;
  readonly lotId: AnyPgColumn;
}

// Deleting a spot asks whether any session ever pointed at it (decision 035).
function spotHistoryIndexes(table: SpotColumns) {
  return [
    index('parking_session_assigned_spot_id_lot_id_index').on(table.assignedSpotId, table.lotId),
    index('parking_session_confirmed_spot_id_lot_id_index').on(table.confirmedSpotId, table.lotId),
  ];
}

function sessionListIndex(table: { readonly lotId: AnyPgColumn; readonly entryScanAt: ExtraConfigColumn; readonly id: ExtraConfigColumn }) {
  return index('parking_session_lot_entry_scan_index').on(table.lotId, table.entryScanAt.desc().nullsFirst(), table.id.desc().nullsFirst());
}

// The operator's review list: only the flagged sessions that are still open, so the index stays small.
function staleFlaggedIndex(table: { readonly lotId: AnyPgColumn; readonly staleFlaggedAt: ExtraConfigColumn }) {
  return index('parking_session_stale_flagged_by_lot_index').on(table.lotId, table.staleFlaggedAt).where(sql`${table.staleFlaggedAt} is not null and ${ACTIVE_SESSION}`);
}

function lotReadIndexes(table: SpotColumns & { readonly entryScanAt: ExtraConfigColumn; readonly id: ExtraConfigColumn; readonly staleFlaggedAt: ExtraConfigColumn }) {
  return [...spotHistoryIndexes(table), sessionListIndex(table), staleFlaggedIndex(table)];
}

// An app session names its driver and plate; a web session names none, and carries its token, its Stripe customer and its hold from the insert.
// An anonymized session, of either kind, names nothing that leads back to a person or a card (decision 059).
const IDENTITY_COMPLETE = sql`(anonymized_at is null and identity_kind = 'ACCOUNT' and user_id is not null and plate is not null and web_token_hash is null)
  or (anonymized_at is null and identity_kind = 'WEB' and user_id is null and vehicle_id is null and plate is null
    and web_token_hash is not null and stripe_customer_id is not null and payment_intent_id is not null)
  or (anonymized_at is not null and user_id is null and vehicle_id is null and plate is null and web_token_hash is null
    and stripe_customer_id is null and payment_intent_id is null and card_last4 is null and consumed_spot_hold_id is null)`;

type AmountColumns = 'surplusPaidCents' | 'unpaidCents' | 'pendingSurplusCents' | 'pricingIncrementCents' | 'pricingIncrementMinutes' | 'pricingDailyCapCents';

function amountChecks(table: Readonly<Record<AmountColumns, ExtraConfigColumn>>) {
  return [
    check('parking_session_surplus_not_negative', sql`${table.surplusPaidCents} >= 0 and ${table.unpaidCents} >= 0`),
    check('parking_session_pending_surplus_not_negative', sql`${table.pendingSurplusCents} >= 0`),
    check(
      'parking_session_pricing_positive',
      sql`${table.pricingIncrementCents} > 0 and ${table.pricingIncrementMinutes} > 0 and ${table.pricingDailyCapCents} > 0`,
    ),
  ];
}

// One payment opens one web session at most, and a token names one session.
function identityRules(table: { readonly paymentIntentId: ExtraConfigColumn; readonly identityKind: ExtraConfigColumn; readonly webTokenHash: ExtraConfigColumn }) {
  return [
    check('parking_session_identity_complete', IDENTITY_COMPLETE),
    uniqueIndex('parking_session_web_payment_intent_index').on(table.paymentIntentId).where(sql`${table.identityKind} = 'WEB'`),
    uniqueIndex('parking_session_web_token_hash_index').on(table.webTokenHash),
  ];
}

// The daily purge's search: the closed sessions not yet anonymized, by the instant they closed.
function awaitingAnonymizationIndex(table: { readonly exitAt: ExtraConfigColumn; readonly cancelledAt: ExtraConfigColumn; readonly anonymizedAt: ExtraConfigColumn }) {
  return index('parking_session_awaiting_anonymization_index')
    .on(sql`coalesce(${table.exitAt}, ${table.cancelledAt})`)
    .where(sql`${table.anonymizedAt} is null`);
}

export const parkingSession = pgTable(
  'parking_session',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    identityKind: sessionIdentityKind('identity_kind').notNull().default('ACCOUNT'),
    // Null for a WEB session: the visitor has no account, no vehicle and no plate.
    userId: uuid('user_id').references(() => appUser.id),
    vehicleId: uuid('vehicle_id').references(() => vehicle.id, { onDelete: 'set null' }),
    plate: text('plate'),
    // WEB only: the hash of the session token kept in the visitor's cookie, and the customer Stripe created for the wallet's card.
    webTokenHash: text('web_token_hash'),
    stripeCustomerId: text('stripe_customer_id'),
    // The vehicle's needs at entry, the ones the spot was chosen with: a later change to the vehicle never changes them (story #219).
    isElectric: boolean('is_electric').notNull().default(false),
    hasAccessiblePermit: boolean('has_accessible_permit').notNull().default(false),
    isOversize: boolean('is_oversize').notNull().default(false),
    lotId: uuid('lot_id')
      .notNull()
      .references(() => parkingLot.id),
    assignedSpotId: uuid('assigned_spot_id').notNull(),
    entryGateId: uuid('entry_gate_id').notNull(),
    state: parkingSessionState('state').notNull().default('CREATED'),
    // The hold this entry used, put back by the cancellation when the driver never drove through (decision 016).
    consumedSpotHoldId: uuid('consumed_spot_hold_id').references(() => spotHold.id),
    paymentIntentId: text('payment_intent_id'),
    authorizedCents: integer('authorized_cents').notNull(),
    // The last four digits of the card held at entry, for the receipt; null for a session opened before decision 025.
    cardLast4: text('card_last4'),
    // The lot's pricing at entry (D1): a later change to the lot never reprices a session already inside.
    pricingIncrementCents: integer('pricing_increment_cents').notNull(),
    pricingIncrementMinutes: integer('pricing_increment_minutes').notNull(),
    pricingDailyCapCents: integer('pricing_daily_cap_cents').notNull(),
    entryScanAt: timestamp('entry_scan_at', { withTimezone: true }).notNull().defaultNow(),
    entryConfirmedAt: timestamp('entry_confirmed_at', { withTimezone: true }),
    parkedAt: timestamp('parked_at', { withTimezone: true }),
    // Why the session is presumed parked; kept as history when the driver later corrects the spot.
    presumedBy: parkingSessionPresumption('presumed_by'),
    // The aisle the device last saw at the walk, when it was not the assigned spot's: the driver is asked where they parked.
    parkedAisleId: uuid('parked_aisle_id'),
    // When the API asked the driver where they parked: the 30 minutes of silence run from here, while parked_at keeps the walk's time (story #146).
    parkedAskedAt: timestamp('parked_asked_at', { withTimezone: true }),
    // The spot the driver said they parked in; the assigned spot stays as the history of the entry.
    confirmedSpotId: uuid('confirmed_spot_id'),
    parkedAnsweredAt: timestamp('parked_answered_at', { withTimezone: true }),
    // Set by the hourly check when an open session has shown no proof of presence for 7 days (Q46, decision 043); cleared when the operator confirms the vehicle.
    staleFlaggedAt: timestamp('stale_flagged_at', { withTimezone: true }),
    // The operator's physical check: a proof of presence that restarts the 7 days. The member is kept here, never in the event payload (decision 037).
    presenceConfirmedAt: timestamp('presence_confirmed_at', { withTimezone: true }),
    presenceConfirmedBy: uuid('presence_confirmed_by').references(() => appUser.id),
    // The dashboard user who closed the stale session at its last proof; kept here, never in the event payload (decision 037).
    staffClosedBy: uuid('staff_closed_by').references(() => appUser.id),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    // Set together when the exit captures the amount and closes the session as CLOSED_PAID (decision 023).
    exitAt: timestamp('exit_at', { withTimezone: true }),
    exitIdentification: exitIdentification('exit_identification'),
    capturedCents: integer('captured_cents'),
    // The amount fixed at the tap when Stripe could not be reached; the retry captures exactly this, under the same idempotency key (decision 026).
    pendingCaptureCents: integer('pending_capture_cents'),
    // The surplus Stripe could not settle at the tap; the retry charges it after the capture (decision 027).
    pendingSurplusCents: integer('pending_surplus_cents').notNull().default(0),
    // What the exit charged beyond the card hold for a stay over 24 hours, and what the card refused of it (decision 027).
    surplusPaidCents: integer('surplus_paid_cents').notNull().default(0),
    unpaidCents: integer('unpaid_cents').notNull().default(0),
    // The instant the exit loop closed after the exit opened (decision 024); null while it has not, and for good when it closes too late.
    exitPassageAt: timestamp('exit_passage_at', { withTimezone: true }),
    // Set with the cancellation when a card hold exists; cleared once Stripe confirms the release, so a failed release is retried.
    holdReleasePending: boolean('hold_release_pending').notNull().default(false),
    holdReleaseAttemptedAt: timestamp('hold_release_attempted_at', { withTimezone: true }),
    // Set by the daily purge 90 days after the session closed, with every identifying column cleared (decision 059).
    anonymizedAt: timestamp('anonymized_at', { withTimezone: true }),
  },
  (table) => [
    unique('parking_session_id_lot_id_unique').on(table.id, table.lotId),
    sameLotForeignKey('parking_session_entry_gate_in_same_lot_fk', [table.entryGateId, table.lotId], gate),
    sameLotForeignKey('parking_session_spot_in_same_lot_fk', [table.assignedSpotId, table.lotId], spot),
    sameLotForeignKey('parking_session_confirmed_spot_in_same_lot_fk', [table.confirmedSpotId, table.lotId], spot),
    sameLotForeignKey('parking_session_parked_aisle_in_same_lot_fk', [table.parkedAisleId, table.lotId], aisle),
    ...stateChecks(table),
    ...amountChecks(table),
    ...identityRules(table),
    awaitingAnonymizationIndex(table),
    uniqueIndex('parking_session_one_active_per_user_index').on(table.userId).where(ACTIVE_SESSION),
    uniqueIndex('parking_session_one_active_per_spot_index').on(table.assignedSpotId).where(ACTIVE_SESSION),
    uniqueIndex('parking_session_one_active_per_confirmed_spot_index').on(table.confirmedSpotId).where(ACTIVE_SESSION),
    index('parking_session_hold_release_pending_index').on(table.holdReleaseAttemptedAt.asc().nullsFirst(), table.id).where(sql`${table.holdReleasePending}`),
    ...lotReadIndexes(table),
    index('parking_session_awaiting_signal_by_lot_index').on(table.lotId).where(sql`${table.state} in ('ENTRY_CONFIRMED', 'PARKED_UNCONFIRMED')`),
  ],
);

// Every spot the driver reported taken before parking, kept flagged to check; the exit releases them (decision 022).
export const parkingSessionReportedSpot = pgTable(
  'parking_session_reported_spot',
  {
    sessionId: uuid('session_id').notNull(),
    spotId: uuid('spot_id').notNull(),
    lotId: uuid('lot_id').notNull(),
    reportedAt: timestamp('reported_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ name: 'parking_session_reported_spot_pk', columns: [table.sessionId, table.spotId] }),
    sameLotForeignKey('parking_session_reported_spot_session_in_same_lot_fk', [table.sessionId, table.lotId], parkingSession),
    sameLotForeignKey('parking_session_reported_spot_spot_in_same_lot_fk', [table.spotId, table.lotId], spot),
    index('parking_session_reported_spot_spot_id_lot_id_index').on(table.spotId, table.lotId),
  ],
);

export const gateCommand = pgTable(
  'gate_command',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gateId: uuid('gate_id').notNull(),
    lotId: uuid('lot_id').notNull(),
    kind: gateCommandKind('kind').notNull(),
    sessionId: uuid('session_id').references(() => parkingSession.id),
    issuedAt: timestamp('issued_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
    // The gate's own count, in commit order: the console's cursor (docs/decisions/048).
    sequence: integer('sequence').notNull(),
  },
  (table) => [
    foreignKey({
      name: 'gate_command_gate_in_same_lot_fk',
      columns: [table.gateId, table.lotId],
      foreignColumns: [gate.id, gate.lotId],
    }),
    index('gate_command_gate_id_issued_at_index').on(table.gateId, table.issuedAt, table.id),
    unique('gate_command_gate_id_sequence_unique').on(table.gateId, table.sequence),
    index('gate_command_session_id_index').on(table.sessionId),
  ],
);
