import { AISLE_MINOR_STATEMENT_PATTERNS, type AisleMinorStatementLabel } from './aisleMinorStatementLabels.ts';
import { AISLE_REMOVAL_STATEMENT_PATTERNS, type AisleRemovalStatementLabel } from './aisleRemovalStatementLabels.ts';
import { LEVEL_REMOVAL_STATEMENT_PATTERNS, type LevelRemovalStatementLabel } from './levelRemovalStatementLabels.ts';

// The statements that change aisles outside the lot map repository: an aisle's minor, its removal, a level's removal.
export type AisleStatementLabel = AisleMinorStatementLabel | AisleRemovalStatementLabel | LevelRemovalStatementLabel;

export const AISLE_STATEMENT_PATTERNS: readonly (readonly [AisleStatementLabel, RegExp])[] = [
  ...AISLE_MINOR_STATEMENT_PATTERNS,
  ...LEVEL_REMOVAL_STATEMENT_PATTERNS,
  ...AISLE_REMOVAL_STATEMENT_PATTERNS,
];
