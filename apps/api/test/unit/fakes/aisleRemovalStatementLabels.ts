// The statements of an aisle removal: what still holds the aisle, then its spots, the entry gates opening onto it, then the aisle itself.
export type AisleRemovalStatementLabel =
  | 'read-aisle-use'
  | 'delete-aisle-spots-without-history'
  | 'retire-aisle-spots'
  | 'clear-aisle-entry-gates'
  | 'delete-aisle-without-history'
  | 'retire-aisle';

export const AISLE_REMOVAL_STATEMENT_PATTERNS: readonly (readonly [AisleRemovalStatementLabel, RegExp])[] = [
  ['read-aisle-use', /as in_use from aisle/],
  ['delete-aisle-spots-without-history', /delete from spot where spot\.aisle_id/],
  ['retire-aisle-spots', /update spot set retired_at[\s\S]*where spot\.aisle_id/],
  ['clear-aisle-entry-gates', /update gate set entry_aisle_id = null where gate\.entry_aisle_id/],
  ['delete-aisle-without-history', /delete from aisle/],
  ['retire-aisle', /update aisle set retired_at/],
];
