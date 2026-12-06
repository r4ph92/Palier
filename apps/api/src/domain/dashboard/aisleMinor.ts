import type { DashboardLotMap } from '@palier/shared-types';
import { aisleMinorErrors, type AisleMinorChange } from '@palier/shared-types/aisleMinor';
import { firstFieldError } from '@palier/shared-types/fieldErrors';
import type { AisleMinorRepository } from './AisleMinorRepository.ts';
import { DashboardRefusedError } from './DashboardRefusedError.ts';
import { changeLotMap, type LotMapSources } from './lotMap.ts';
import type { MemberAisle } from './lotSpots.ts';

export interface AisleMinorSources extends LotMapSources {
  readonly aisleMinors: AisleMinorRepository;
}

// The rule runs before any read, so a refused minor says nothing about whether the lot or the aisle exists.
export function changeAisleMinorOfMember(sources: AisleMinorSources, aisle: MemberAisle, change: AisleMinorChange): Promise<DashboardLotMap> {
  const refusal = firstFieldError(aisleMinorErrors(change));
  if (refusal !== null) {
    throw new DashboardRefusedError(refusal);
  }
  const placement = { lotId: aisle.lotId, aisleId: aisle.aisleId };
  return changeLotMap(sources, aisle, (operatorId) => sources.aisleMinors.changeAisleMinor(operatorId, placement, change.beaconMinor));
}
