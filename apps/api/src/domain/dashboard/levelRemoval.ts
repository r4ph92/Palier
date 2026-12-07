import type { DashboardLotMap } from '@palier/shared-types';
import type { LevelRemovalRepository } from './LevelRemovalRepository.ts';
import { changeLotMap, type LotMapSources, type MemberLevel } from './lotMap.ts';

export interface LevelRemovalSources extends LotMapSources {
  readonly levelRemovals: LevelRemovalRepository;
}

// Answers the map without the level, so the level list, the plan and the beacon table drop it and its aisles together.
export function removeLevelOfMember(sources: LevelRemovalSources, level: MemberLevel): Promise<DashboardLotMap> {
  const placement = { lotId: level.lotId, levelId: level.levelId };
  return changeLotMap(sources, level, (operatorId) => sources.levelRemovals.removeLevel(operatorId, placement));
}
