// The statements of a level removal: what still holds the level, its aisles' spots, its aisles, the exit lane, the level, the order.
// Checked before the aisle removal's patterns, which a level's aisle statements would match too.
export type LevelRemovalStatementLabel =
  | 'read-level-use'
  | 'delete-level-spots-without-history'
  | 'retire-level-spots'
  | 'clear-level-entry-gates'
  | 'delete-level-aisles-without-history'
  | 'retire-level-aisles'
  | 'move-exit-lane'
  | 'delete-exit-lane'
  | 'delete-level-without-history'
  | 'retire-level'
  | 'renumber-levels';

export const LEVEL_REMOVAL_STATEMENT_PATTERNS: readonly (readonly [LevelRemovalStatementLabel, RegExp])[] = [
  ['read-level-use', /as is_last_level/],
  ['delete-level-spots-without-history', /delete from spot using aisle/],
  ['retire-level-spots', /update spot set retired_at[\s\S]*from aisle/],
  ['clear-level-entry-gates', /update gate set entry_aisle_id = null from aisle/],
  ['delete-level-aisles-without-history', /delete from aisle where aisle\.level_id[\s\S]*not aisle\.is_exit_lane/],
  ['retire-level-aisles', /update aisle set retired_at = now\(\) where aisle\.level_id/],
  ['move-exit-lane', /update aisle set level_id = first_remaining\.id/],
  ['delete-exit-lane', /delete from aisle where aisle\.level_id[\s\S]*and aisle\.is_exit_lane$/],
  ['delete-level-without-history', /delete from level/],
  ['retire-level', /update level set retired_at/],
  ['renumber-levels', /update level set display_order = ranked\.position/],
];
