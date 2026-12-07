import { sql, type SQL } from 'drizzle-orm';
import type { EntrySessionState } from '@palier/shared-types';
import type { PaidExit } from '../../domain/exits/ExitRepository.ts';
import type { WebSessionFinder, WebSessionRecord } from '../../domain/webEntries/WebSessionFinder.ts';
import type { Database } from './database.ts';

interface WebSessionRow extends Record<string, unknown> {
  readonly id: string;
  readonly lot_id: string;
  readonly lot_name: string;
  readonly state: EntrySessionState;
  readonly number: string;
  readonly aisle_code: string;
  readonly level_code: string;
  readonly entry_scan_at: Date | string;
  readonly pricing_increment_cents: number;
  readonly pricing_increment_minutes: number;
  readonly pricing_daily_cap_cents: number;
  readonly payment_intent_id: string | null;
  readonly authorized_cents: number;
  readonly exit_at: Date | string | null;
  readonly captured_cents: number | null;
  readonly surplus_paid_cents: number;
  readonly unpaid_cents: number;
  readonly card_last4: string | null;
}

// The unique index on web_token_hash serves the lookup; the identity kind keeps an app session out even if a hash ever matched.
export class PostgresWebSessionFinder implements WebSessionFinder {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  findByTokenHash(tokenHash: string, enteredSince: Date): Promise<WebSessionRecord | null> {
    return this.#findWhere(sql`ps.web_token_hash = ${tokenHash} and ps.entry_scan_at >= ${enteredSince.toISOString()}::timestamptz`);
  }

  findById(sessionId: string): Promise<WebSessionRecord | null> {
    return this.#findWhere(sql`ps.id = ${sessionId}`);
  }

  async #findWhere(condition: SQL): Promise<WebSessionRecord | null> {
    const rows = await this.#database.execute<WebSessionRow>(sql`
      select ps.id, ps.lot_id, lot.name as lot_name, ps.state, spot.number, aisle.code as aisle_code, level.code as level_code, ps.entry_scan_at,
        ps.pricing_increment_cents, ps.pricing_increment_minutes, ps.pricing_daily_cap_cents, ps.payment_intent_id, ps.authorized_cents,
        ps.exit_at, ps.captured_cents, ps.surplus_paid_cents, ps.unpaid_cents, ps.card_last4
      from parking_session ps
      join parking_lot lot on lot.id = ps.lot_id
      join spot on spot.id = coalesce(ps.confirmed_spot_id, ps.assigned_spot_id)
      join aisle on aisle.id = spot.aisle_id
      join level on level.id = aisle.level_id
      where ${condition} and ps.identity_kind = 'WEB'`);
    const row = rows[0];
    return row === undefined ? null : webSessionOf(row);
  }
}

function webSessionOf(row: WebSessionRow): WebSessionRecord {
  return {
    id: row.id,
    lotId: row.lot_id,
    lotName: row.lot_name,
    state: row.state,
    spot: { number: row.number, levelCode: row.level_code, aisleCode: row.aisle_code },
    enteredAt: new Date(row.entry_scan_at),
    pricing: { incrementCents: row.pricing_increment_cents, incrementMinutes: row.pricing_increment_minutes, dailyCapCents: row.pricing_daily_cap_cents },
    paymentIntentId: row.payment_intent_id,
    authorizedCents: row.authorized_cents,
    paidExit: paidExitOf(row),
    cardLast4: row.card_last4,
  };
}

function paidExitOf(row: WebSessionRow): PaidExit | null {
  if (row.state !== 'CLOSED_PAID' || row.exit_at === null || row.captured_cents === null) {
    return null;
  }
  return { exitedAt: new Date(row.exit_at), capturedCents: row.captured_cents, surplusPaidCents: row.surplus_paid_cents, unpaidCents: row.unpaid_cents };
}
