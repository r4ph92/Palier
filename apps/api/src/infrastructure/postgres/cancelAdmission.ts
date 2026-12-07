import { sql } from 'drizzle-orm';
import { cancelCreatedSession } from './cancelCreatedSession.ts';
import type { Database, Transaction } from './database.ts';
import { logFailedAdmission } from './entryEvents.ts';
import { LOT_LOCK_TRANSACTION, lockParkingLot } from './lockParkingLot.ts';

// An entry undone by its own request, app or web: the spot is freed and an attached hold is marked for the cancellation job.
export async function cancelAdmission(database: Database, sessionId: string, now: Date): Promise<void> {
  await database.transaction(async (tx) => {
    const lotId = await lotOfSession(tx, sessionId);
    if (lotId === undefined) {
      return;
    }
    await lockParkingLot(tx, lotId);
    if (await cancelCreatedSession(tx, sessionId, now)) {
      await logFailedAdmission(tx, { sessionId, lotId });
    }
  }, LOT_LOCK_TRANSACTION);
}

// Read before the lot lock, which needs the lot; the lot of a session never changes.
async function lotOfSession(tx: Transaction, sessionId: string): Promise<string | undefined> {
  const rows = await tx.execute<{ lot_id: string }>(sql`select lot_id from parking_session where id = ${sessionId}`);
  return rows[0]?.lot_id;
}
