import type { LevelOrderRequest } from '@palier/shared-types';
import type { AisleDraft, AisleEdit } from '@palier/shared-types/aisleDraft';
import { isMoveOfCurrentOrder } from '../../domain/dashboard/levelOrder.ts';
import {
  LOT_MAP_WRITTEN,
  type AislePlacement,
  type LevelPlacement,
  type LotMapRefusal,
  type LotMapRepository,
  type LotMapWrite,
  type StoredLotMap,
} from '../../domain/dashboard/LotMapRepository.ts';
import type { RecordedBatteryReading } from '../../domain/equipment/batteryReadings.ts';
import type { Database, Transaction } from './database.ts';
import type { OwnedLot } from './lockParkingLot.ts';
import { lotMapOf, type LotMapRow } from './lotMapRows.ts';
import {
  editAisleStatement,
  insertAisleStatement,
  insertExitLaneStatement,
  insertLevelStatement,
  readLevelIdsStatement,
  readLotMapStatement,
  readOwnedLotIdStatement,
  recordAisleBatteryStatement,
  renameLevelStatement,
  reorderLevelsStatement,
} from './lotMapStatements.ts';
import { AISLE_CODE_UNIQUE, AISLE_MINOR_UNIQUE, LEVEL_CODE_UNIQUE } from './lotSchema.ts';
import { writeInOwnedLot } from './ownedLotWrite.ts';
import { violatedUniqueConstraintOf } from './uniqueViolation.ts';

type Executor = Pick<Transaction, 'execute'>;
type LockedWrite = (tx: Executor) => Promise<LotMapWrite>;

const TAKEN_BY_CONSTRAINT: ReadonlyMap<string, LotMapRefusal> = new Map([
  [LEVEL_CODE_UNIQUE, 'LEVEL_CODE_TAKEN'],
  [AISLE_CODE_UNIQUE, 'AISLE_CODE_TAKEN'],
  [AISLE_MINOR_UNIQUE, 'AISLE_MINOR_TAKEN'],
]);

export class PostgresLotMapRepository implements LotMapRepository {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  async readLotMap(operatorId: string, lotId: string): Promise<StoredLotMap | null> {
    return lotMapOf(lotId, await this.#database.execute<LotMapRow>(readLotMapStatement({ operatorId, lotId })));
  }

  addLevel(operatorId: string, lotId: string, code: string): Promise<LotMapWrite> {
    return this.#writeInOwnedLot({ operatorId, lotId }, (tx) => addLevelWithExitLane(tx, { operatorId, lotId }, code));
  }

  reorderLevels(operatorId: string, lotId: string, order: LevelOrderRequest): Promise<LotMapWrite> {
    return this.#writeInOwnedLot({ operatorId, lotId }, (tx) => reorderEveryLevel(tx, { operatorId, lotId }, order));
  }

  addAisle(operatorId: string, placement: LevelPlacement, aisle: AisleDraft): Promise<LotMapWrite> {
    return this.#writeInOwnedLot({ operatorId, lotId: placement.lotId }, async (tx) => {
      const inserted = await tx.execute(insertAisleStatement(operatorId, placement, aisle));
      return inserted.length === 0 ? 'LEVEL_NOT_FOUND' : LOT_MAP_WRITTEN;
    });
  }

  renameLevel(operatorId: string, placement: LevelPlacement, code: string): Promise<LotMapWrite> {
    return this.#writeInOwnedLot({ operatorId, lotId: placement.lotId }, async (tx) => {
      const renamed = await tx.execute(renameLevelStatement(operatorId, placement, code));
      return renamed.length === 0 ? 'LEVEL_NOT_FOUND' : LOT_MAP_WRITTEN;
    });
  }

  editAisle(operatorId: string, placement: AislePlacement, edit: AisleEdit): Promise<LotMapWrite> {
    return this.#writeInOwnedLot({ operatorId, lotId: placement.lotId }, async (tx) => {
      const edited = await tx.execute(editAisleStatement(operatorId, placement, edit));
      return edited.length === 0 ? 'AISLE_NOT_FOUND' : LOT_MAP_WRITTEN;
    });
  }

  async recordBeaconBattery(operatorId: string, placement: AislePlacement, reading: RecordedBatteryReading): Promise<LotMapWrite> {
    const recorded = await this.#database.execute(recordAisleBatteryStatement(operatorId, placement, reading));
    if (recorded.length > 0) {
      return LOT_MAP_WRITTEN;
    }
    return this.#batteryRefusalOf({ operatorId, lotId: placement.lotId });
  }

  // Read only after a write that changed nothing, to tell another operator's lot from an aisle that is not in the lot.
  async #batteryRefusalOf(lot: OwnedLot): Promise<LotMapRefusal> {
    const owned = await this.#database.execute(readOwnedLotIdStatement(lot));
    return owned.length === 0 ? 'LOT_NOT_FOUND' : 'AISLE_NOT_FOUND';
  }

  async #writeInOwnedLot(lot: OwnedLot, write: LockedWrite): Promise<LotMapWrite> {
    try {
      return await writeInOwnedLot(this.#database, lot, write);
    } catch (error) {
      return takenRefusalOrThrow(error);
    }
  }
}

async function addLevelWithExitLane(tx: Executor, lot: OwnedLot, code: string): Promise<LotMapWrite> {
  const [inserted] = await tx.execute<{ readonly id: string }>(insertLevelStatement(lot, code));
  if (inserted === undefined) {
    return 'LEVEL_LIMIT_REACHED';
  }
  await tx.execute(insertExitLaneStatement(lot.operatorId, inserted.id));
  return LOT_MAP_WRITTEN;
}

async function reorderEveryLevel(tx: Executor, lot: OwnedLot, order: LevelOrderRequest): Promise<LotMapWrite> {
  const current = await tx.execute<{ readonly id: string }>(readLevelIdsStatement(lot));
  if (!isMoveOfCurrentOrder(order, current.map(({ id }) => id))) {
    return 'LEVEL_ORDER_INVALID';
  }
  await tx.execute(reorderLevelsStatement(lot, order.levelIds));
  return LOT_MAP_WRITTEN;
}

// A unique constraint refused the insert or the update: the code or the minor is already taken in this lot or level.
function takenRefusalOrThrow(error: unknown): LotMapRefusal {
  const refusal = TAKEN_BY_CONSTRAINT.get(violatedUniqueConstraintOf(error) ?? '');
  if (refusal === undefined) {
    throw error;
  }
  return refusal;
}
