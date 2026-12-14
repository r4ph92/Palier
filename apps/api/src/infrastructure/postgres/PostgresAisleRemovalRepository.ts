import type { AisleRemovalRepository, AisleRemovalWrite } from '../../domain/dashboard/AisleRemovalRepository.ts';
import { LOT_MAP_WRITTEN, type AislePlacement } from '../../domain/dashboard/LotMapRepository.ts';
import {
  clearAisleEntryGatesStatement,
  deleteAisleSpotsWithoutHistoryStatement,
  deleteAisleWithoutHistoryStatement,
  readAisleUseStatement,
  retireAisleSpotsStatement,
  retireAisleStatement,
} from './aisleRemovalStatements.ts';
import type { Database, Transaction } from './database.ts';
import { writeInOwnedLot } from './ownedLotWrite.ts';

interface AisleUseRow extends Record<string, unknown> {
  readonly in_use: boolean;
}

export class PostgresAisleRemovalRepository implements AisleRemovalRepository {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  // Entries, holds and answers take the same lot lock, so nothing claims a spot of the aisle between the check and the removal.
  removeAisle(operatorId: string, placement: AislePlacement): Promise<AisleRemovalWrite> {
    return writeInOwnedLot(this.#database, { operatorId, lotId: placement.lotId }, (tx) => removeUnusedAisle(tx, operatorId, placement));
  }
}

async function removeUnusedAisle(tx: Transaction, operatorId: string, placement: AislePlacement): Promise<AisleRemovalWrite> {
  const [use] = await tx.execute<AisleUseRow>(readAisleUseStatement(operatorId, placement));
  if (use === undefined) {
    return 'AISLE_NOT_FOUND';
  }
  if (use.in_use) {
    return 'AISLE_IN_USE';
  }
  await tx.execute(deleteAisleSpotsWithoutHistoryStatement(placement));
  await tx.execute(retireAisleSpotsStatement(placement));
  await tx.execute(clearAisleEntryGatesStatement(placement));
  await deleteOrRetireAisle(tx, placement);
  return LOT_MAP_WRITTEN;
}

async function deleteOrRetireAisle(tx: Transaction, placement: AislePlacement): Promise<void> {
  const deleted = await tx.execute(deleteAisleWithoutHistoryStatement(placement));
  if (deleted.length === 0) {
    await tx.execute(retireAisleStatement(placement));
  }
}
