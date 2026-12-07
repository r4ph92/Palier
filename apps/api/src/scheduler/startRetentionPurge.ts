import { purgeExpiredData } from '../domain/retention/purgeExpiredData.ts';
import type { Clock } from '../domain/time/Clock.ts';
import { MILLISECONDS_PER_DAY } from '../domain/time/durations.ts';
import type { Database } from '../infrastructure/postgres/database.ts';
import { PostgresRetentionRepository } from '../infrastructure/postgres/PostgresRetentionRepository.ts';
import type { JobLog } from '../domain/JobLog.ts';
import { SingleRun } from './SingleRun.ts';

// purge_expired_events (docs/02), daily and at startup: every API instance may run it, a second run finds nothing left (decision 059).
export function startRetentionPurge(database: Database, clock: Clock, log: JobLog): () => Promise<void> {
  const job = { retention: new PostgresRetentionRepository(database), clock };
  return new SingleRun().startPeriodicTask(() => purgeExpiredData(job, log), {
    logger: log,
    failureMessage: 'Purging expired events and anonymizing sessions failed',
    periodMilliseconds: MILLISECONDS_PER_DAY,
    runAtStart: true,
  });
}
