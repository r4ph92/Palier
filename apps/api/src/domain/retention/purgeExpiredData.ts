import type { JobLog } from '../JobLog.ts';
import { EVENT_RETENTION_HOURS } from '../sessionEvents/SessionEvent.ts';
import type { Clock } from '../time/Clock.ts';
import { MILLISECONDS_PER_HOUR } from '../time/durations.ts';

export interface RetentionCheck {
  readonly now: Date;
  // A session closed at or before this instant is anonymized: the same 90 days as each event's purge date (decision 059).
  readonly closedBefore: Date;
}

export interface PurgeResult {
  readonly deletedEvents: number;
  readonly anonymizedSessions: number;
  readonly deletedSpotHolds: number;
}

export interface RetentionRepository {
  purgeExpired(check: RetentionCheck): Promise<PurgeResult>;
}

export interface RetentionPurgeJob {
  readonly retention: RetentionRepository;
  readonly clock: Clock;
}

export function retentionCheckAt(now: Date): RetentionCheck {
  return { now, closedBefore: new Date(now.getTime() - EVENT_RETENTION_HOURS * MILLISECONDS_PER_HOUR) };
}

// purge_expired_events (docs/02): deletes each event past its purge date and anonymizes each session closed 90 days ago, with no kept subset (decision 051).
export async function purgeExpiredData({ retention, clock }: RetentionPurgeJob, log: JobLog): Promise<void> {
  const result = await retention.purgeExpired(retentionCheckAt(clock()));
  log.info({ ...result }, 'purged the events and anonymized the sessions past their 90 days');
}
