import { sql, type SQL } from 'drizzle-orm';
import type { DashboardLotDetails } from '@palier/shared-types';
import type { LotDraft } from '@palier/shared-types/lotDraft';
import { isSamePricing, type LotPricingChange } from '@palier/shared-types/lotPricing';
import { DashboardRefusedError } from '../../domain/dashboard/DashboardRefusedError.ts';
import type { LotPricingUpdate, LotSetupRepository } from '../../domain/dashboard/LotSetupRepository.ts';
import { storedPricingPolicyOf } from '../../domain/pricing/PricingPolicy.ts';
import type { Database, Transaction } from './database.ts';
import { isSequenceLimitExceeded } from './sequenceLimit.ts';
import { lotDetailsOf, type LotDetailsRow } from './lotDetailsRow.ts';
import { insertPricingChange, pricingChangesOf, selectPricingChanges, type LotPricingChangeRow } from './lotPricingChangeSql.ts';

type Executor = Pick<Database | Transaction, 'execute'>;

const LOT_DETAILS_COLUMNS = sql.raw('id, name, is_online, address, latitude, longitude, capacity, beacon_major, pricing_policy, daily_cap_cents, hold_quota');

export class PostgresLotSetupRepository implements LotSetupRepository {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  // The beacon major comes from the column's sequence; online, pricing and counts keep their defaults.
  async createLot(operatorId: string, { name, address, latitude, longitude, capacity }: LotDraft): Promise<DashboardLotDetails> {
    const created = await detailsOf(this.#database, sql`
      insert into parking_lot (operator_id, name, address, latitude, longitude, capacity, is_online)
      values (${operatorId}, ${name}, ${address}, ${latitude}, ${longitude}, ${capacity}, false)
      returning ${LOT_DETAILS_COLUMNS}`).catch(refuseExhaustedMajors);
    if (created === null) {
      throw new Error('Inserting the lot returned no row.');
    }
    return created;
  }

  // Open sessions keep the pricing copied at their entry (decision 011): only parking_lot changes.
  // The lock holds the previous values steady until the history line that quotes them is written.
  updateLotPricing(operatorId: string, update: LotPricingUpdate): Promise<DashboardLotDetails | null> {
    return this.#database.transaction(async (tx) => {
      const current = await detailsOf(tx, sql`select ${LOT_DETAILS_COLUMNS} from parking_lot where id = ${update.lotId} and operator_id = ${operatorId} for no key update`);
      if (current === null || isSamePricing(current.pricing, update.pricing)) {
        return current;
      }
      const updated = await detailsOf(tx, updatePricing(operatorId, update));
      await tx.execute(insertPricingChange(current.pricing, update));
      return updated;
    });
  }

  findLotDetailsOfOperator(operatorId: string, lotId: string): Promise<DashboardLotDetails | null> {
    return detailsOf(this.#database, sql`select ${LOT_DETAILS_COLUMNS} from parking_lot where id = ${lotId} and operator_id = ${operatorId}`);
  }

  async listPricingChangesOfOperator(operatorId: string, lotId: string): Promise<readonly LotPricingChange[] | null> {
    return pricingChangesOf(await this.#database.execute<LotPricingChangeRow>(selectPricingChanges(operatorId, lotId)));
  }
}

// Caught here so the failed statement, with its parameters, never reaches the error log.
function refuseExhaustedMajors(error: unknown): never {
  throw isSequenceLimitExceeded(error) ? new DashboardRefusedError('BEACON_MAJORS_EXHAUSTED') : error;
}

function updatePricing(operatorId: string, { lotId, pricing }: LotPricingUpdate): SQL {
  return sql`
    update parking_lot
    set pricing_policy = ${JSON.stringify(storedPricingPolicyOf(pricing))}::jsonb, daily_cap_cents = ${pricing.dailyCapCents}, hold_quota = ${pricing.holdQuota}
    where id = ${lotId} and operator_id = ${operatorId}
    returning ${LOT_DETAILS_COLUMNS}`;
}

async function detailsOf(executor: Executor, statement: SQL): Promise<DashboardLotDetails | null> {
  const [row] = await executor.execute<LotDetailsRow>(statement);
  return row === undefined ? null : lotDetailsOf(row);
}
