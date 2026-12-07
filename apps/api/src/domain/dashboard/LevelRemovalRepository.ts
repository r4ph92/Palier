import type { LevelPlacement, LOT_MAP_WRITTEN, LotMapRefusal } from './LotMapRepository.ts';
import type { LevelRemovalRefusal } from './levelRemovalMessages.ts';

export type LevelRemovalWrite = typeof LOT_MAP_WRITTEN | Extract<LotMapRefusal, 'LOT_NOT_FOUND' | 'LOT_BUSY' | 'LEVEL_NOT_FOUND'> | LevelRemovalRefusal;

// The level goes with its aisles and their spots, under the lot lock that entries, holds and answers take (decision 053).
// Refused as ONLINE_LOT_KEEPS_A_LEVEL for the last level of an online lot, then as LEVEL_IN_USE while any of its aisles is in use by decision 050's rule.
// The exit lane moves to the first remaining level, or goes with the last one; the remaining levels are numbered again from 1.
export interface LevelRemovalRepository {
  // A retired level or another lot's level answers LEVEL_NOT_FOUND.
  removeLevel(operatorId: string, placement: LevelPlacement): Promise<LevelRemovalWrite>;
}
