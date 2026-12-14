import { AISLE_STATEMENT_PATTERNS, type AisleStatementLabel } from './aisleStatementLabels.ts';
import { DASHBOARD_STATEMENT_PATTERNS, type DashboardStatementLabel } from './dashboardStatementLabels.ts';
import { IDENTITY_STATEMENT_PATTERNS, type IdentityStatementLabel } from './identityStatementLabels.ts';
import { RETENTION_STATEMENT_PATTERNS, type RetentionStatementLabel } from './retentionStatementLabels.ts';
import { SESSION_MAP_STATEMENT_PATTERNS, type SessionMapStatementLabel } from './sessionMapStatementLabels.ts';

// The labels each feature keeps in its own file, checked before the shared table.
export type FeatureStatementLabel =
  | DashboardStatementLabel
  | IdentityStatementLabel
  | AisleStatementLabel
  | RetentionStatementLabel
  | SessionMapStatementLabel;

export const FEATURE_STATEMENT_PATTERNS: readonly (readonly [FeatureStatementLabel, RegExp])[] = [
  ...IDENTITY_STATEMENT_PATTERNS,
  ...DASHBOARD_STATEMENT_PATTERNS,
  ...AISLE_STATEMENT_PATTERNS,
  ...RETENTION_STATEMENT_PATTERNS,
  ...SESSION_MAP_STATEMENT_PATTERNS,
];
