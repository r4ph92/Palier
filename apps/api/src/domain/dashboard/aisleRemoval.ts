import type { DashboardLotMap } from '@palier/shared-types';
import type { AisleRemovalRepository } from './AisleRemovalRepository.ts';
import { changeLotMap, type LotMapSources } from './lotMap.ts';
import type { MemberAisle } from './lotSpots.ts';

export interface AisleRemovalSources extends LotMapSources {
  readonly aisleRemovals: AisleRemovalRepository;
}

// Answers the map without the aisle, so the plan, the aisle list and the beacon table drop it together.
export function removeAisleOfMember(sources: AisleRemovalSources, aisle: MemberAisle): Promise<DashboardLotMap> {
  const placement = { lotId: aisle.lotId, aisleId: aisle.aisleId };
  return changeLotMap(sources, aisle, (operatorId) => sources.aisleRemovals.removeAisle(operatorId, placement));
}
