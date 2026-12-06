import { AISLE_MINOR_STATEMENT_PATTERNS, type AisleMinorStatementLabel } from './aisleMinorStatementLabels.ts';
import { AISLE_REMOVAL_STATEMENT_PATTERNS, type AisleRemovalStatementLabel } from './aisleRemovalStatementLabels.ts';

// The statements that change one aisle outside the lot map repository: its minor, its removal.
export type AisleStatementLabel = AisleMinorStatementLabel | AisleRemovalStatementLabel;

export const AISLE_STATEMENT_PATTERNS: readonly (readonly [AisleStatementLabel, RegExp])[] = [...AISLE_MINOR_STATEMENT_PATTERNS, ...AISLE_REMOVAL_STATEMENT_PATTERNS];
