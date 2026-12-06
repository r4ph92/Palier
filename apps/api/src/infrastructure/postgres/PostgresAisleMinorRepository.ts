import type { AisleMinorRepository, AisleMinorWrite } from '../../domain/dashboard/AisleMinorRepository.ts';
import { LOT_MAP_WRITTEN, type AislePlacement } from '../../domain/dashboard/LotMapRepository.ts';
import { changeAisleMinorStatement, readEnteringVehicleStatement } from './aisleMinorStatements.ts';
import type { Database, Transaction } from './database.ts';
import { AISLE_MINOR_UNIQUE } from './lotSchema.ts';
import { writeInOwnedLot } from './ownedLotWrite.ts';
import { violatedUniqueConstraintOf } from './uniqueViolation.ts';

interface MinorChange {
  readonly operatorId: string;
  readonly placement: AislePlacement;
  readonly beaconMinor: number;
}

export class PostgresAisleMinorRepository implements AisleMinorRepository {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  // Entries take the same lot lock, so no vehicle enters between the check and the change.
  async changeAisleMinor(operatorId: string, placement: AislePlacement, beaconMinor: number): Promise<AisleMinorWrite> {
    try {
      return await writeInOwnedLot(this.#database, { operatorId, lotId: placement.lotId }, (tx) => changeWhenNoVehicleEnters(tx, { operatorId, placement, beaconMinor }));
    } catch (error) {
      return minorTakenOrThrow(error);
    }
  }
}

async function changeWhenNoVehicleEnters(tx: Transaction, { operatorId, placement, beaconMinor }: MinorChange): Promise<AisleMinorWrite> {
  const entering = await tx.execute(readEnteringVehicleStatement(placement.lotId));
  if (entering.length > 0) {
    return 'VEHICLE_ENTERING';
  }
  const changed = await tx.execute(changeAisleMinorStatement(operatorId, placement, beaconMinor));
  return changed.length === 0 ? 'AISLE_NOT_FOUND' : LOT_MAP_WRITTEN;
}

// The unique minor per lot refused the change: another aisle of the lot already answers this minor.
function minorTakenOrThrow(error: unknown): AisleMinorWrite {
  if (violatedUniqueConstraintOf(error) !== AISLE_MINOR_UNIQUE) {
    throw error;
  }
  return 'AISLE_MINOR_TAKEN';
}
