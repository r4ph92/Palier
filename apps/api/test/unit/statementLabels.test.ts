import { describe, expect, it } from 'vitest';
import { PostgresParkedAnswerRepository } from '../../src/infrastructure/postgres/PostgresParkedAnswerRepository.ts';
import { PostgresSpotTakenReportRepository } from '../../src/infrastructure/postgres/PostgresSpotTakenReportRepository.ts';
import { answeredSpotRow, answeringSessionRow } from './fakes/answerRows.ts';
import { ScriptedSql } from './fakes/scriptedSql.ts';
import { matchingLabels, type StatementPatterns } from './fakes/matchingLabels.ts';
import { STATEMENT_PATTERNS, type StatementLabel } from './fakes/statementLabels.ts';

const DRIVER_ID = '00000000-0000-4000-8000-000000000501';
const SESSION_ID = '00000000-0000-4000-8000-000000000951';
const LOT_ID = '00000000-0000-4000-8000-000000000101';
const OWN_PATTERN_LABELS: readonly StatementLabel[] = ['lock-answering-session', 'lock-answered-spot', 'lock-reporting-session', 'read-report-history', 'record-reported-spot', 'reassign-spot'];

async function answerStatements(): Promise<ScriptedSql> {
  const sql = new ScriptedSql()
    .answer('read-session-lot', [{ lot_id: LOT_ID }])
    .answer('lock-answering-session', [answeringSessionRow()])
    .answer('lock-answered-spot', [answeredSpotRow()])
    .answer('occupy-answered-spot', [{ id: 'spot' }])
    .answer('flag-assigned-spot', [{ id: 'spot' }])
    .answer('confirm-parked-spot', [{ id: SESSION_ID }]);
  await new PostgresParkedAnswerRepository(sql.database()).answer({ sessionId: SESSION_ID, driverId: DRIVER_ID, spotNumber: 'B-3' });
  return sql;
}

async function reportStatements(): Promise<ScriptedSql> {
  const lockedSession = { state: 'ENTRY_CONFIRMED', assigned_spot_id: 'spot', assigned_spot_number: 'A-1', assigned_spot_state: 'OCCUPIED', assigned_aisle_id: 'aisle', is_electric: false, has_accessible_permit: false, is_oversize: false };
  const sql = new ScriptedSql()
    .answer('read-session-lot', [{ lot_id: LOT_ID }])
    .answer('lock-reporting-session', [lockedSession])
    .answer('read-report-history', [{ reported: 0 }])
    .answer('flag-assigned-spot', [{ id: 'spot' }])
    .answer('read-free-spots', [])
    .answer('ask-where-parked', [{ id: SESSION_ID }]);
  await new PostgresSpotTakenReportRepository(sql.database()).report({ sessionId: SESSION_ID, driverId: DRIVER_ID, spotNumber: 'A-1' });
  return sql;
}

function swapped(patterns: StatementPatterns, first: StatementLabel, second: StatementLabel): StatementPatterns {
  const entryOf = (label: StatementLabel) => patterns.filter(([name]) => name === label);
  const [firstEntry] = entryOf(first);
  const [secondEntry] = entryOf(second);
  if (firstEntry === undefined || secondEntry === undefined) {
    throw new Error(`${first} or ${second} has no pattern.`);
  }
  return patterns.map((entry) => (entry === firstEntry ? secondEntry : entry === secondEntry ? firstEntry : entry));
}

describe('statement labels of the answer and report repositories', () => {
  it.each([
    ['answer', answerStatements],
    ['report', reportStatements],
  ])('keeps the label of every statement of the %s when the two session locks swap places in the table', async (_flow, run) => {
    const { statements } = await run();
    const reversed = swapped(STATEMENT_PATTERNS, 'lock-answering-session', 'lock-reporting-session');

    expect(statements.map(({ text }) => (matchingLabels(text, reversed)[0] ?? 'unknown'))).toEqual(statements.map(({ label }) => label));
  });

  it.each([
    ['answer', answerStatements],
    ['report', reportStatements],
  ])('lets a pattern of these flows recognize only its own statement in the %s', async (_flow, run) => {
    const { statements } = await run();

    statements
      .filter(({ label }) => OWN_PATTERN_LABELS.includes(label))
      .forEach(({ label, text }) => expect(matchingLabels(text, STATEMENT_PATTERNS).filter((matching) => OWN_PATTERN_LABELS.includes(matching))).toEqual([label]));
  });
});
