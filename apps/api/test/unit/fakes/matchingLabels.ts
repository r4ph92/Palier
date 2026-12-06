import type { StatementLabel } from './statementLabels.ts';

export type StatementPatterns = readonly (readonly [StatementLabel, RegExp])[];

// Every label whose pattern matches the statement, in table order.
export function matchingLabels(text: string, patterns: StatementPatterns): StatementLabel[] {
  return patterns.filter(([, pattern]) => pattern.test(text)).map(([label]) => label);
}
