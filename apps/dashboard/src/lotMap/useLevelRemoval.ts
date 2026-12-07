import type { DashboardLotMap, DashboardMapLevel } from '@palier/shared-types';
import { dashboardClient } from '../api/dashboardClient.ts';
import { useMapRemoval, type MapRemoval } from './useMapRemoval.ts';

export interface LevelRemovalTarget {
  readonly lotId: string;
  readonly onRemoved: (map: DashboardLotMap, level: DashboardMapLevel) => void;
  // The level left the map under the page: it reads the map again; false when that read failed.
  readonly onStale: () => Promise<boolean>;
}

export type LevelRemoval = MapRemoval<DashboardMapLevel>;

export function useLevelRemoval({ lotId, onRemoved, onStale }: LevelRemovalTarget): LevelRemoval {
  return useMapRemoval({ send: (level) => dashboardClient.removeLevel(lotId, level.id), onRemoved, goneCode: 'LEVEL_NOT_FOUND', onStale });
}
