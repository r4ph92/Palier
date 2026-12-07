import { sql, type SQL } from 'drizzle-orm';
import type { RetentionCheck } from '../../domain/retention/purgeExpiredData.ts';
import type { Transaction } from './database.ts';

type Executor = Pick<Transaction, 'execute'>;

interface PurgeCountRow extends Record<string, unknown> {
  readonly anonymized_sessions: number;
  readonly deleted_events: number;
}

export interface SessionPurgeCount {
  readonly anonymizedSessions: number;
  readonly deletedEvents: number;
}

// A closed session whose payment is settled: a pending capture or an unreleased hold still needs its payment intent.
const SETTLED_CLOSED_SESSION = sql`state in ('CLOSED_PAID', 'CLOSED_BY_STAFF', 'CANCELLED') and not hold_release_pending`;

function anonymizeClosedSessions({ now, closedBefore }: RetentionCheck): SQL {
  return sql`
    update parking_session
    set user_id = null, vehicle_id = null, plate = null, web_token_hash = null, stripe_customer_id = null,
      payment_intent_id = null, card_last4 = null, consumed_spot_hold_id = null, anonymized_at = ${now.toISOString()}::timestamptz
    where anonymized_at is null and ${SETTLED_CLOSED_SESSION}
      and coalesce(exit_at, cancelled_at) <= ${closedBefore.toISOString()}::timestamptz
    returning id`;
}

// One statement: an anonymized session loses every event, even one written after its exit and not yet past its own purge date.
export async function anonymizeSessionsAndPurgeEvents(executor: Executor, check: RetentionCheck): Promise<SessionPurgeCount> {
  const rows = await executor.execute<PurgeCountRow>(sql`
    with anonymized as (${anonymizeClosedSessions(check)}),
    deleted as (
      delete from event_log
      where purge_after <= ${check.now.toISOString()}::timestamptz or session_id in (select id from anonymized)
      returning 1)
    select (select count(*) from anonymized)::int as anonymized_sessions, (select count(*) from deleted)::int as deleted_events`);
  return { anonymizedSessions: rows[0]?.anonymized_sessions ?? 0, deletedEvents: rows[0]?.deleted_events ?? 0 };
}

// A spot hold names its driver; once no open or recent session points at it, an old one goes too. Runs after the anonymization cleared the links.
export async function deleteExpiredSpotHolds(executor: Executor, { closedBefore }: RetentionCheck): Promise<number> {
  const rows = await executor.execute(sql`
    delete from spot_hold
    where status <> 'ACTIVE' and expires_at <= ${closedBefore.toISOString()}::timestamptz
      and not exists (select 1 from parking_session ps where ps.consumed_spot_hold_id = spot_hold.id)
    returning id`);
  return rows.length;
}
