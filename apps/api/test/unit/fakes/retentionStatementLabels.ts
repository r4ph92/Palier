// The statements of the daily purge: sessions anonymized with their events deleted, then the old spot holds.
export type RetentionStatementLabel = 'anonymize-and-purge-events' | 'delete-expired-spot-holds';

export const RETENTION_STATEMENT_PATTERNS: readonly (readonly [RetentionStatementLabel, RegExp])[] = [
  ['anonymize-and-purge-events', /with anonymized as/],
  ['delete-expired-spot-holds', /delete from spot_hold/],
];
