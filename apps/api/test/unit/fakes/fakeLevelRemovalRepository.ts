import type { LevelRemovalRepository, LevelRemovalWrite } from '../../../src/domain/dashboard/LevelRemovalRepository.ts';
import { LOT_MAP_WRITTEN, type LevelPlacement } from '../../../src/domain/dashboard/LotMapRepository.ts';
import type { FakeLevel, FakeLotMapRepository } from './fakeLotMapRepository.ts';
import type { FakeLotStore } from './fakeLotSetupRepository.ts';

// Removes levels from the lot map fake, keeping what the SQL keeps: the lot lock, an online lot's last level, an aisle in use, the exit lane.
export class FakeLevelRemovalRepository implements LevelRemovalRepository {
  // Levels with an aisle in use by decision 050's rule.
  readonly levelsInUse = new Set<string>();
  readonly #lots: FakeLotStore;
  readonly #lotMaps: FakeLotMapRepository;

  constructor(lots: FakeLotStore, lotMaps: FakeLotMapRepository) {
    this.#lots = lots;
    this.#lotMaps = lotMaps;
  }

  removeLevel(operatorId: string, placement: LevelPlacement): Promise<LevelRemovalWrite> {
    return Promise.resolve(this.#removeOrRefusal(operatorId, placement));
  }

  #removeOrRefusal(operatorId: string, { lotId, levelId }: LevelPlacement): LevelRemovalWrite {
    if (this.#lots.indexOf(operatorId, lotId) < 0) {
      return 'LOT_NOT_FOUND';
    }
    if (this.#lotMaps.busyLots.has(lotId)) {
      return 'LOT_BUSY';
    }
    const levels = this.#levelsOf(lotId);
    const removed = levels.find(({ id }) => id === levelId);
    if (removed === undefined) {
      return 'LEVEL_NOT_FOUND';
    }
    if (levels.length === 1 && this.#lots.byId(lotId)?.isOnline === true) {
      return 'ONLINE_LOT_KEEPS_A_LEVEL';
    }
    if (this.levelsInUse.has(levelId)) {
      return 'LEVEL_IN_USE';
    }
    this.#remove(removed, levels.filter((level) => level !== removed));
    return LOT_MAP_WRITTEN;
  }

  #levelsOf(lotId: string): FakeLevel[] {
    return this.#lotMaps.levels.filter((level) => level.lotId === lotId).sort((left, right) => left.displayOrder - right.displayOrder);
  }

  #remove(removed: FakeLevel, remaining: readonly FakeLevel[]): void {
    const exitLane = removed.aisles.find(({ isExitLane }) => isExitLane);
    if (exitLane !== undefined) {
      remaining[0]?.aisles.push(exitLane);
    }
    this.#lotMaps.levels.splice(this.#lotMaps.levels.indexOf(removed), 1);
    remaining.forEach((level, index) => {
      level.displayOrder = index + 1;
    });
  }
}
