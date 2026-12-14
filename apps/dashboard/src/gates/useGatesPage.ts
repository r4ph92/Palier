import type { DashboardLotGates, DashboardLotMap } from '@palier/shared-types';
import type { Resource } from '../api/useResource.ts';
import type { SavedResource } from '../api/useSavedResource.ts';
import { useLotMap } from '../lotMap/useLotMap.ts';
import { entryAisleChoicesOf, type EntryAisleChoice } from './entryAisleChoices.ts';
import type { GateRefreshes } from './gateNotice.ts';
import { useLotGates } from './useLotGates.ts';

export interface GatesPageData {
  readonly lotGates: DashboardLotGates;
  readonly entryAisles: readonly EntryAisleChoice[];
}

export interface GatesPageResource {
  readonly resource: Resource<GatesPageData>;
  readonly reload: () => void;
  readonly isReloading: boolean;
  readonly show: (lotGates: DashboardLotGates) => void;
  readonly refreshes: GateRefreshes;
}

// The gates and the lot's plan, whose aisles each entry gate can open onto: the page shows once both are read.
export function useGatesPage(lotId: string): GatesPageResource {
  const gates = useLotGates(lotId);
  const map = useLotMap(lotId);
  const reload = () => {
    gates.reload();
    map.reload();
  };
  return {
    resource: pageResourceOf(gates, map),
    reload,
    isReloading: gates.isReloading || map.isReloading,
    show: gates.show,
    refreshes: { gates: gates.refresh, aisles: map.refresh },
  };
}

function pageResourceOf(gates: SavedResource<DashboardLotGates>, map: SavedResource<DashboardLotMap>): Resource<GatesPageData> {
  if (gates.resource.status === 'failed') {
    return gates.resource;
  }
  if (map.resource.status === 'failed') {
    return map.resource;
  }
  if (gates.resource.status === 'loading' || map.resource.status === 'loading') {
    return { status: 'loading' };
  }
  const lotGates = gates.latest ?? gates.resource.value;
  return { status: 'ready', value: { lotGates, entryAisles: entryAisleChoicesOf(map.latest ?? map.resource.value) } };
}
