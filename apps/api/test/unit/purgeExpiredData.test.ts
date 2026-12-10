import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { purgeExpiredData, retentionCheckAt, type RetentionCheck, type RetentionRepository } from '../../src/domain/retention/purgeExpiredData.ts';
import { MILLISECONDS_PER_DAY } from '../../src/domain/time/durations.ts';

const NOW = new Date('2027-03-01T08:00:00Z');
const SOURCE_DIRECTORY = fileURLToPath(new URL('../../src/', import.meta.url));
const migration = readFileSync(new URL('../../drizzle/0058_session_anonymization.sql', import.meta.url), 'utf8');

function daysBefore(instant: Date, days: number): Date {
  return new Date(instant.getTime() - days * MILLISECONDS_PER_DAY);
}

function isAnonymizedAt(check: RetentionCheck, closedAt: Date): boolean {
  return closedAt.getTime() <= check.closedBefore.getTime();
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts'))
    .map((file) => join(directory, file));
}

function recordingRepository(): RetentionRepository & { readonly checks: RetentionCheck[] } {
  const checks: RetentionCheck[] = [];
  return {
    checks,
    purgeExpired: (check) => {
      checks.push(check);
      return Promise.resolve({ deletedEvents: 9, anonymizedSessions: 2, deletedSpotHolds: 1 });
    },
  };
}

describe('purgeExpiredData, the daily purge (story #80)', () => {
  it('reads the clock once and anonymizes what closed 90 days ago, counted in hours', async () => {
    const retention = recordingRepository();

    await purgeExpiredData({ retention, clock: () => NOW }, { info: vi.fn(), warn: vi.fn(), error: vi.fn() });

    expect(retention.checks).toEqual([{ now: NOW, closedBefore: new Date('2026-12-01T08:00:00Z') }]);
  });

  it('AC1 and AC2: a session closed 91 days ago is anonymized, one closed 89 days ago is untouched', () => {
    const check = retentionCheckAt(NOW);

    expect(isAnonymizedAt(check, daysBefore(NOW, 91))).toBe(true);
    expect(isAnonymizedAt(check, daysBefore(NOW, 89))).toBe(false);
  });

  it('logs the counts only, never a session or a driver', async () => {
    const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };

    await purgeExpiredData({ retention: recordingRepository(), clock: () => NOW }, log);

    expect(log.info).toHaveBeenCalledWith(
      { deletedEvents: 9, anonymizedSessions: 2, deletedSpotHolds: 1 },
      'purged the events and anonymized the sessions past their 90 days',
    );
  });
});

describe('every event carries its purge date (story #80, AC4)', () => {
  it('writes the log through one insert, which sets purge_after 2160 hours after the occurrence', () => {
    const writers = sourceFiles(SOURCE_DIRECTORY).filter((file) => readFileSync(file, 'utf8').includes('into event_log'));

    expect(writers.map((file) => file.slice(SOURCE_DIRECTORY.length))).toEqual(['infrastructure/postgres/sessionEventStatements.ts']);
    const writer = readFileSync(writers[0] ?? '', 'utf8');
    expect(writer).toContain('insert into event_log (session_id, lot_id, kind, payload, occurred_at, purge_after)');
    expect(writer).toContain('${occurredAt} + make_interval(hours => ${EVENT_RETENTION_HOURS}::int)');
  });
});

describe('migration 0058, the anonymized session (story #80)', () => {
  it('adds the anonymization instant and indexes the closed sessions still to anonymize', () => {
    expect(migration).toContain('ALTER TABLE "parking_session" ADD COLUMN "anonymized_at" timestamp with time zone;');
    expect(migration).toContain(
      'CREATE INDEX "parking_session_awaiting_anonymization_index" ON "parking_session" USING btree (coalesce("exit_at", "cancelled_at")) WHERE "parking_session"."anonymized_at" is null;',
    );
  });

  it('lets an anonymized session of either kind name nobody, and refuses one that still names someone', () => {
    const anonymizedBranch = migration.replace(/\s+/g, ' ');

    expect(anonymizedBranch).toContain(
      'or (anonymized_at is not null and user_id is null and vehicle_id is null and plate is null and web_token_hash is null and stripe_customer_id is null and payment_intent_id is null and card_last4 is null and consumed_spot_hold_id is null)',
    );
    expect(anonymizedBranch).toContain("(anonymized_at is null and identity_kind = 'ACCOUNT'");
    expect(anonymizedBranch).toContain("(anonymized_at is null and identity_kind = 'WEB'");
  });
});
