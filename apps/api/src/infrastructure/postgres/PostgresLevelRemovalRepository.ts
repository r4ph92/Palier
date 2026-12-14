import type { LevelRemovalRepository, LevelRemovalWrite } from '../../domain/dashboard/LevelRemovalRepository.ts';
import type { LevelRemovalRefusal } from '../../domain/dashboard/levelRemovalMessages.ts';
import { LOT_MAP_WRITTEN, type LevelPlacement } from '../../domain/dashboard/LotMapRepository.ts';
import type { Database, Transaction } from './database.ts';
import {
  clearLevelEntryGatesStatement,
  deleteExitLaneStatement,
  deleteLevelAislesWithoutHistoryStatement,
  deleteLevelSpotsWithoutHistoryStatement,
  deleteLevelWithoutHistoryStatement,
  moveExitLaneStatement,
  readLevelUseStatement,
  renumberLevelsStatement,
  retireLevelAislesStatement,
  retireLevelSpotsStatement,
  retireLevelStatement,
} from './levelRemovalStatements.ts';
import { writeInOwnedLot } from './ownedLotWrite.ts';

interface LevelUseRow extends Record<string, unknown> {
  readonly in_use: boolean;
  readonly is_last_level: boolean;
  readonly is_online: boolean;
}

export class PostgresLevelRemovalRepository implements LevelRemovalRepository {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  // Entries, holds, answers and going online take the same lot lock, so nothing changes the level or the lot between the check and the removal.
  removeLevel(operatorId: string, placement: LevelPlacement): Promise<LevelRemovalWrite> {
    return writeInOwnedLot(this.#database, { operatorId, lotId: placement.lotId }, (tx) => removeUnusedLevel(tx, operatorId, placement));
  }
}

async function removeUnusedLevel(tx: Transaction, operatorId: string, placement: LevelPlacement): Promise<LevelRemovalWrite> {
  const [use] = await tx.execute<LevelUseRow>(readLevelUseStatement(operatorId, placement));
  if (use === undefined) {
    return 'LEVEL_NOT_FOUND';
  }
  const refusal = refusalOf(use);
  if (refusal !== null) {
    return refusal;
  }
  await removeLevelAisles(tx, placement);
  await relocateExitLane(tx, placement);
  await deleteOrRetireLevel(tx, placement);
  await tx.execute(renumberLevelsStatement(placement.lotId));
  return LOT_MAP_WRITTEN;
}

// The lasting reason first: waiting for a vehicle to leave never lets an online lot lose its last level.
function refusalOf({ in_use, is_last_level, is_online }: LevelUseRow): LevelRemovalRefusal | null {
  if (is_online && is_last_level) {
    return 'ONLINE_LOT_KEEPS_A_LEVEL';
  }
  return in_use ? 'LEVEL_IN_USE' : null;
}

async function removeLevelAisles(tx: Transaction, placement: LevelPlacement): Promise<void> {
  await tx.execute(deleteLevelSpotsWithoutHistoryStatement(placement));
  await tx.execute(retireLevelSpotsStatement(placement));
  await tx.execute(clearLevelEntryGatesStatement(placement));
  await tx.execute(deleteLevelAislesWithoutHistoryStatement(placement));
  await tx.execute(retireLevelAislesStatement(placement));
}

async function relocateExitLane(tx: Transaction, placement: LevelPlacement): Promise<void> {
  await tx.execute(moveExitLaneStatement(placement));
  await tx.execute(deleteExitLaneStatement(placement));
}

async function deleteOrRetireLevel(tx: Transaction, placement: LevelPlacement): Promise<void> {
  const deleted = await tx.execute(deleteLevelWithoutHistoryStatement(placement));
  if (deleted.length === 0) {
    await tx.execute(retireLevelStatement(placement));
  }
}
