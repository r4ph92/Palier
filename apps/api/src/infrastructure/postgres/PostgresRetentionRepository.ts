import type { PurgeResult, RetentionCheck, RetentionRepository } from '../../domain/retention/purgeExpiredData.ts';
import type { Database } from './database.ts';
import { anonymizeSessionsAndPurgeEvents, deleteExpiredSpotHolds } from './retentionStatements.ts';

// One transaction, no lot lock: a settled closed session has no other writer, and a hold past its expiry is never used again.
export class PostgresRetentionRepository implements RetentionRepository {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  purgeExpired(check: RetentionCheck): Promise<PurgeResult> {
    return this.#database.transaction(async (tx) => {
      const sessions = await anonymizeSessionsAndPurgeEvents(tx, check);
      const deletedSpotHolds = await deleteExpiredSpotHolds(tx, check);
      return { ...sessions, deletedSpotHolds };
    });
  }
}
