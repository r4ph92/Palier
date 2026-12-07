import type { DashboardLotMap, DashboardMapAisle } from '@palier/shared-types';
import { dashboardClient } from '../api/dashboardClient.ts';
import { useMapRemoval, type MapRemoval } from './useMapRemoval.ts';

export interface AisleRemovalTarget {
  readonly lotId: string;
  readonly onRemoved: (map: DashboardLotMap, aisle: DashboardMapAisle) => void;
  // The aisle left the map under the page: it reads the map again; false when that read failed.
  readonly onStale: () => Promise<boolean>;
}

export type AisleRemoval = MapRemoval<DashboardMapAisle>;

export function useAisleRemoval({ lotId, onRemoved, onStale }: AisleRemovalTarget): AisleRemoval {
  return useMapRemoval({ send: (aisle) => dashboardClient.removeAisle(lotId, aisle.id), onRemoved, goneCode: 'AISLE_NOT_FOUND', onStale });
}
