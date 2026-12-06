import type { VehicleNeeds } from '../vehicles/VehicleRepository.ts';
import { spotFits } from '../spots/spotCategories.ts';
import type { FreeSpot } from './chooseSpot.ts';
import { chooseSpotFor } from './chooseSpotFor.ts';

export interface ReportedSpot {
  readonly id: string;
  readonly aisleId: string;
  // Spots this session reported before: handing one back would let a report past the cap (story #129).
  readonly earlierReportIds?: ReadonlySet<string>;
}

// A driver who finds their spot taken stays in its aisle when a fitting spot is free there, before the need groups of the
// whole lot (decision 022). No spot the session reported is handed back, even freed by an operator. Null when nothing fits.
export function chooseReplacementSpot(needs: VehicleNeeds, freeSpots: readonly FreeSpot[], reported: ReportedSpot): FreeSpot | null {
  const fitting = freeSpots.filter((spot) => !wasReported(spot, reported) && spotFits(needs, spot));
  const inReportedAisle = fitting.filter((spot) => spot.aisleId === reported.aisleId);
  return chooseSpotFor(needs, inReportedAisle) ?? chooseSpotFor(needs, fitting);
}

function wasReported(spot: FreeSpot, reported: ReportedSpot): boolean {
  return spot.id === reported.id || reported.earlierReportIds?.has(spot.id) === true;
}
