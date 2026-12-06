import type { AislePlacement, LOT_MAP_WRITTEN, LotMapRefusal } from './LotMapRepository.ts';
import type { AisleRemovalRefusal } from './aisleRemovalMessages.ts';

export type AisleRemovalWrite = typeof LOT_MAP_WRITTEN | Extract<LotMapRefusal, 'LOT_NOT_FOUND' | 'LOT_BUSY' | 'AISLE_NOT_FOUND'> | AisleRemovalRefusal;

// The aisle goes with its spots, under the lot lock that entries, holds and answers take (decision 050).
// Refused as AISLE_IN_USE while one of its spots is in use by #66's rule, or a driver's question points at it.
// An aisle nothing ever pointed at is deleted; one that past visits name is retired, freeing its code and minor.
export interface AisleRemovalRepository {
  // The exit lane, a retired aisle or another lot's aisle answers AISLE_NOT_FOUND.
  removeAisle(operatorId: string, placement: AislePlacement): Promise<AisleRemovalWrite>;
}
