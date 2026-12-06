// The statements of a beacon minor change: the vehicle on its way, then the change itself.
export type AisleMinorStatementLabel = 'read-entering-vehicle' | 'change-aisle-minor';

export const AISLE_MINOR_STATEMENT_PATTERNS: readonly (readonly [AisleMinorStatementLabel, RegExp])[] = [
  ['read-entering-vehicle', /select 1 as entering from parking_session/],
  ['change-aisle-minor', /update aisle set beacon_minor/],
];
