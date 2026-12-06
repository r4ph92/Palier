import type { AisleMinorRepository, AisleMinorWrite } from '../../../src/domain/dashboard/AisleMinorRepository.ts';
import { LOT_MAP_WRITTEN, type AislePlacement, type StoredMapAisle } from '../../../src/domain/dashboard/LotMapRepository.ts';
import type { FakeLotMapRepository } from './fakeLotMapRepository.ts';
import type { FakeLotStore } from './fakeLotSetupRepository.ts';

// Changes the minors of the lot map fake, keeping what the SQL keeps: the lot lock, a vehicle on its way, the exit lane, one minor per lot.
export class FakeAisleMinorRepository implements AisleMinorRepository {
  // Lots where a vehicle is between the entry gate and its spot.
  readonly enteringLots = new Set<string>();
  readonly #lots: FakeLotStore;
  readonly #lotMaps: FakeLotMapRepository;

  constructor(lots: FakeLotStore, lotMaps: FakeLotMapRepository) {
    this.#lots = lots;
    this.#lotMaps = lotMaps;
  }

  changeAisleMinor(operatorId: string, placement: AislePlacement, beaconMinor: number): Promise<AisleMinorWrite> {
    return Promise.resolve(this.#changeOrRefusal(operatorId, placement, beaconMinor));
  }

  #changeOrRefusal(operatorId: string, { lotId, aisleId }: AislePlacement, beaconMinor: number): AisleMinorWrite {
    if (this.#lots.indexOf(operatorId, lotId) < 0) {
      return 'LOT_NOT_FOUND';
    }
    if (this.#lotMaps.busyLots.has(lotId)) {
      return 'LOT_BUSY';
    }
    if (this.enteringLots.has(lotId)) {
      return 'VEHICLE_ENTERING';
    }
    return this.#change(lotId, aisleId, beaconMinor);
  }

  #change(lotId: string, aisleId: string, beaconMinor: number): AisleMinorWrite {
    const aisles = this.#lotMaps.levels.filter((level) => level.lotId === lotId).flatMap(({ aisles: levelAisles }) => levelAisles);
    const aisle = aisles.find(({ id, isExitLane }) => id === aisleId && !isExitLane);
    if (aisle === undefined) {
      return 'AISLE_NOT_FOUND';
    }
    if (aisles.some(({ id, beaconMinor: taken }) => id !== aisleId && taken === beaconMinor)) {
      return 'AISLE_MINOR_TAKEN';
    }
    this.#replace(aisle, { ...aisle, beaconMinor });
    return LOT_MAP_WRITTEN;
  }

  #replace(aisle: StoredMapAisle, changed: StoredMapAisle): void {
    const level = this.#lotMaps.levels.find(({ aisles }) => aisles.includes(aisle));
    level?.aisles.splice(level.aisles.indexOf(aisle), 1, changed);
  }
}
