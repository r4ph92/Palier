import type { AislePlacement, LOT_MAP_WRITTEN, LotMapRefusal } from './LotMapRepository.ts';
import type { AisleMinorRefusal } from './aisleMinorMessages.ts';

export type AisleMinorWrite = typeof LOT_MAP_WRITTEN | Extract<LotMapRefusal, 'LOT_NOT_FOUND' | 'LOT_BUSY' | 'AISLE_NOT_FOUND' | 'AISLE_MINOR_TAKEN'> | AisleMinorRefusal;

// A driver's app reads the minors once, at the walk signal, across the whole lot, and a parked session keeps aisle ids:
// the only unsafe moment is a vehicle between the entry gate and its spot, so the change waits until none is.
export interface AisleMinorRepository {
  // Under the lot lock that entries take; the exit lane is no aisle whose minor changes, so it answers AISLE_NOT_FOUND.
  changeAisleMinor(operatorId: string, placement: AislePlacement, beaconMinor: number): Promise<AisleMinorWrite>;
}
