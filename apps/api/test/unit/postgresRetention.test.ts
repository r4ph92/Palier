import { describe, expect, it } from 'vitest';
import { retentionCheckAt } from '../../src/domain/retention/purgeExpiredData.ts';
import { PostgresReceiptRepository } from '../../src/infrastructure/postgres/PostgresReceiptRepository.ts';
import { PostgresRetentionRepository } from '../../src/infrastructure/postgres/PostgresRetentionRepository.ts';
import { PostgresWebSessionFinder } from '../../src/infrastructure/postgres/PostgresWebSessionFinder.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';

const NOW = new Date('2027-03-01T08:00:00Z');
const CHECK = retentionCheckAt(NOW);
const IDENTIFYING_COLUMNS = ['user_id', 'vehicle_id', 'plate', 'web_token_hash', 'stripe_customer_id', 'payment_intent_id', 'card_last4', 'consumed_spot_hold_id'];
const KEPT_COLUMNS = ['lot_id', 'entry_scan_at', 'exit_at', 'captured_cents', 'surplus_paid_cents', 'identity_kind', 'state'];

function oneLine(text: string | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

async function purgeWith(scripted: ScriptedSql) {
  return new PostgresRetentionRepository(scripted.database()).purgeExpired(CHECK);
}

async function purgeStatement(): Promise<string> {
  const scripted = new ScriptedSql();
  await purgeWith(scripted);
  return oneLine(scripted.statement('anonymize-and-purge-events')?.text);
}

function setClauseOf(statement: string): string {
  return statement.slice(statement.indexOf(' set '), statement.indexOf(' where '));
}

describe('the daily purge in Postgres (story #80)', () => {
  it('anonymizes and deletes the events in one statement, then the old spot holds, in one transaction', async () => {
    const scripted = new ScriptedSql()
      .answer('anonymize-and-purge-events', [{ anonymized_sessions: 2, deleted_events: 9 }])
      .answer('delete-expired-spot-holds', [{ id: 'a' }]);

    const result = await purgeWith(scripted);

    expect(scripted.labels()).toEqual(['anonymize-and-purge-events', 'delete-expired-spot-holds']);
    expect(scripted.transactionsOf('anonymize-and-purge-events')).toEqual(scripted.transactionsOf('delete-expired-spot-holds'));
    expect(result).toEqual({ anonymizedSessions: 2, deletedEvents: 9, deletedSpotHolds: 1 });
  });

  it('AC1: clears the account, vehicle, plate, web token and Stripe customer of Julie’s session closed 91 days ago', async () => {
    const setClause = setClauseOf(await purgeStatement());

    for (const column of IDENTIFYING_COLUMNS) {
      expect(setClause).toContain(`${column} = null`);
    }
    expect(setClause).toContain('anonymized_at = $1::timestamptz');
  });

  it('AC1: keeps its lot, day, duration and amount on the row, the source of the daily occupancy aggregate', async () => {
    const setClause = setClauseOf(await purgeStatement());

    for (const column of KEPT_COLUMNS) {
      expect(setClause).not.toContain(column);
    }
  });

  it('AC1: deletes every event past its purge date and every event of a session it anonymized', async () => {
    const scripted = new ScriptedSql();
    await purgeWith(scripted);

    const statement = scripted.statement('anonymize-and-purge-events');
    expect(oneLine(statement?.text)).toContain('delete from event_log where purge_after <= $3::timestamptz or session_id in (select id from anonymized)');
    expect(statement?.params).toEqual([NOW.toISOString(), CHECK.closedBefore.toISOString(), NOW.toISOString()]);
  });

  it('AC2: compares the closing instant with 90 days before now, so a session closed 89 days ago is not matched', async () => {
    expect(await purgeStatement()).toContain('and coalesce(exit_at, cancelled_at) <= $2::timestamptz');
    expect(CHECK.closedBefore.toISOString()).toBe('2026-12-01T08:00:00.000Z');
  });

  it('AC3: anonymizes only closed sessions, never one still open after 90 days, nor one whose payment is unsettled', async () => {
    const statement = await purgeStatement();

    expect(statement).toContain("where anonymized_at is null and state in ('CLOSED_PAID', 'CLOSED_BY_STAFF', 'CANCELLED') and not hold_release_pending");
    expect(statement).not.toMatch(/'(CREATED|ENTRY_CONFIRMED|PARKED_\w+|CLOSED_CAPTURE_PENDING)'/);
  });

  it('AC6: anonymizes a paid visit like any other and keeps no subset anywhere: no insert, no copy', async () => {
    const scripted = new ScriptedSql();
    await purgeWith(scripted);

    const statements = scripted.statements.map(({ text }) => oneLine(text)).join(' ');
    expect(statements).toContain("'CLOSED_PAID'");
    expect(statements).not.toMatch(/insert into|create table|purge_after = /);
  });

  it('deletes only finished spot holds expired 90 days ago that no session still points at', async () => {
    const scripted = new ScriptedSql();
    await purgeWith(scripted);

    const statement = scripted.statement('delete-expired-spot-holds');
    expect(oneLine(statement?.text)).toBe(
      "delete from spot_hold where status <> 'ACTIVE' and expires_at <= $1::timestamptz and not exists (select 1 from parking_session ps where ps.consumed_spot_hold_id = spot_hold.id) returning id",
    );
    expect(statement?.params).toEqual([CHECK.closedBefore.toISOString()]);
  });
});

describe('what an anonymized session no longer shows (story #80, AC5)', () => {
  it('leaves the anonymized session out of Julie’s receipts, which are read by her account', async () => {
    const scripted = new ScriptedSql();

    await new PostgresReceiptRepository(scripted.database()).listPaidSessions('julie');

    expect(oneLine(scripted.statements[0]?.text)).toContain('where ps.user_id = $1 and ps.state = \'CLOSED_PAID\'');
  });

  it('finds a web session by its token hash only, so a cleared hash reads « Session introuvable »', async () => {
    const scripted = new ScriptedSql();

    const found = await new PostgresWebSessionFinder(scripted.database()).findByTokenHash('hash', new Date(0));

    expect(oneLine(scripted.statements[0]?.text)).toContain('where ps.web_token_hash = $1');
    expect(found).toBeNull();
  });
});
