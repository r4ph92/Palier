import type { SpotCategory } from '@palier/shared-types';
import type { VehicleNeeds } from '../vehicles/VehicleRepository.ts';

export interface SpotFlags {
  readonly isEv: boolean;
  readonly isAccessible: boolean;
  readonly isOversize: boolean;
}

// A spot with two flags belongs to both categories; standard means no flag at all.
const CATEGORY_MEMBERSHIP: Readonly<Record<SpotCategory, (flags: SpotFlags) => boolean>> = {
  standard: ({ isEv, isAccessible, isOversize }) => !isEv && !isAccessible && !isOversize,
  electric: ({ isEv }) => isEv,
  accessible: ({ isAccessible }) => isAccessible,
  oversize: ({ isOversize }) => isOversize,
};

export function isInCategory(flags: SpotFlags, category: SpotCategory): boolean {
  return CATEGORY_MEMBERSHIP[category](flags);
}

// Electric and accessible spots go only to a vehicle with that need, even when the spot has another flag too,
// and an oversize vehicle fits only an oversize spot.
export function spotFits(needs: VehicleNeeds, flags: SpotFlags): boolean {
  return (!flags.isEv || needs.isElectric) && (!flags.isAccessible || needs.hasAccessiblePermit) && (!needs.isOversize || flags.isOversize);
}
