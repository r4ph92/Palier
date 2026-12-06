import { sql } from 'drizzle-orm';
import type { SpotReportedTakenPayload } from '../../domain/sessionEvents/SessionEvent.ts';
import type { Transaction } from './database.ts';
import { appendSessionEvent } from './sessionEventStatements.ts';
import type { AssignedSpotRow } from './spotClaim.ts';

// The spot the report locked as the session's own, and whether the report flagged it to check.
export interface LoggedReport {
  readonly sessionId: string;
  readonly lotId: string;
  readonly reportedSpot: { readonly id: string; readonly number: string };
  readonly flaggedToCheck: boolean;
}

// Dated by the transaction clock, the one the new spot's occupation and the reassignment are written at.
export async function logReassignment(tx: Transaction, report: LoggedReport, newSpot: AssignedSpotRow): Promise<void> {
  await appendSessionEvent(tx, {
    sessionId: report.sessionId,
    lotId: report.lotId,
    occurredAt: sql`now()`,
    event: { kind: 'SPOT_REPORTED_TAKEN', payload: { ...reportedFactsOf(report), outcome: 'REASSIGNED', newSpotId: newSpot.id, newSpotNumber: newSpot.number } },
  });
}

// Dated by parked_at, which the question the driver now answers was written at.
export async function logNoneFree(tx: Transaction, report: LoggedReport): Promise<void> {
  await appendSessionEvent(tx, {
    sessionId: report.sessionId,
    lotId: report.lotId,
    occurredAt: 'parked_at',
    event: { kind: 'SPOT_REPORTED_TAKEN', payload: { ...reportedFactsOf(report), outcome: 'NONE_FREE' } },
  });
}

type ReportedFacts = Pick<SpotReportedTakenPayload, 'reportedSpotId' | 'reportedSpotNumber' | 'flaggedToCheck'>;

function reportedFactsOf({ reportedSpot, flaggedToCheck }: LoggedReport): ReportedFacts {
  return { reportedSpotId: reportedSpot.id, reportedSpotNumber: reportedSpot.number, flaggedToCheck };
}
