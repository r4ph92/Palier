import type { AisleRemovalRepository, AisleRemovalWrite } from '../../../src/domain/dashboard/AisleRemovalRepository.ts';
import { LOT_MAP_WRITTEN, type AislePlacement } from '../../../src/domain/dashboard/LotMapRepository.ts';
import type { FakeLotMapRepository } from './fakeLotMapRepository.ts';
import type { FakeLotStore } from './fakeLotSetupRepository.ts';

// Removes aisles from the lot map fake, keeping what the SQL keeps: the lot lock, the exit lane, an aisle still in use.
export class FakeAisleRemovalRepository implements AisleRemovalRepository {
  // Aisles with a spot in use or a driver's question pointing at them.
  readonly aislesInUse = new Set<string>();
  readonly #lots: FakeLotStore;
  readonly #lotMaps: FakeLotMapRepository;

  constructor(lots: FakeLotStore, lotMaps: FakeLotMapRepository) {
    this.#lots = lots;
    this.#lotMaps = lotMaps;
  }

  removeAisle(operatorId: string, placement: AislePlacement): Promise<AisleRemovalWrite> {
    return Promise.resolve(this.#removeOrRefusal(operatorId, placement));
  }

  #removeOrRefusal(operatorId: string, { lotId, aisleId }: AislePlacement): AisleRemovalWrite {
    if (this.#lots.indexOf(operatorId, lotId) < 0) {
      return 'LOT_NOT_FOUND';
    }
    if (this.#lotMaps.busyLots.has(lotId)) {
      return 'LOT_BUSY';
    }
    const level = this.#lotMaps.levels.find((candidate) => candidate.lotId === lotId && candidate.aisles.some(({ id, isExitLane }) => id === aisleId && !isExitLane));
    if (level === undefined) {
      return 'AISLE_NOT_FOUND';
    }
    if (this.aislesInUse.has(aisleId)) {
      return 'AISLE_IN_USE';
    }
    level.aisles.splice(level.aisles.findIndex(({ id }) => id === aisleId), 1);
    return LOT_MAP_WRITTEN;
  }
}
