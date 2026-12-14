// The statement the current-session read runs for an outdoor level's GPS map (decision 064).
export type SessionMapStatementLabel = 'read-level-map-spots';

export const SESSION_MAP_STATEMENT_PATTERNS: readonly (readonly [SessionMapStatementLabel, RegExp])[] = [
  ['read-level-map-spots', /spot\.map_corners\s+from spot join aisle/],
];
