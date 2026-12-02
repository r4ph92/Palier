// The statements of a "Place prise" report: the session and its report history, the record, then the new spot.
export type SpotTakenStatementLabel = 'lock-reporting-session' | 'read-report-history' | 'record-reported-spot' | 'reassign-spot';

export const SPOT_TAKEN_STATEMENT_PATTERNS: readonly (readonly [SpotTakenStatementLabel, RegExp])[] = [
  ['lock-reporting-session', /assigned\.number as assigned_spot_number[\s\S]*for update of ps/],
  ['read-report-history', /select count\(\*\)::int as reported[\s\S]*from parking_session_reported_spot/],
  ['record-reported-spot', /insert into parking_session_reported_spot/],
  ['reassign-spot', /update parking_session set assigned_spot_id/],
];
