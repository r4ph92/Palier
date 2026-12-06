import { sql, type SQL } from 'drizzle-orm';
import type { OpeningWindow } from '../../domain/gates/OpeningWindow.ts';
import type { PassageEntry, PassageLedger, RecordedPassage, RecordedReplay, ReplayEntry } from '../../domain/gates/PassageLedger.ts';
import type { Database, Transaction } from './database.ts';
import { LOT_LOCK_TRANSACTION, lockParkingLot } from './lockParkingLot.ts';
import { isWithinOpeningWindow } from './openingWindowSql.ts';
import { appendSessionEvent } from './sessionEventStatements.ts';

interface VehicleCountRow extends Record<string, unknown> {
  readonly vehicle_count: number;
}

interface ReplayRow extends Record<string, unknown> {
  readonly vehicle_count: number;
  readonly counted: number;
}

interface ConfirmedSessionRow extends Record<string, unknown> {
  readonly id: string;
  readonly assigned_spot_id: string;
  readonly issued_at: string;
}

export class PostgresPassageLedger implements PassageLedger {
  readonly #database: Database;

  constructor(database: Database) {
    this.#database = database;
  }

  recordPassage(entry: PassageEntry): Promise<RecordedPassage> {
    return this.#database.transaction(async (tx) => {
      const vehicleCount = await countVehicle(tx, entry);
      // Each step is a no-op unless the gate is of its kind: confirmOpening at an entry, attachExitPassage at an exit.
      const confirmedSessionId = await confirmOpening(tx, entry);
      const exitedSessionId = await attachExitPassage(tx, entry);
      return { vehicleCount, confirmedSessionId, exitedSessionId };
    }, LOT_LOCK_TRANSACTION);
  }

  recordReplay(entry: ReplayEntry): Promise<RecordedReplay> {
    return this.#database.transaction((tx) => countReplayedVehicles(tx, entry), LOT_LOCK_TRANSACTION);
  }
}

async function countVehicle(tx: Transaction, entry: PassageEntry): Promise<number> {
  const rows = await tx.execute<VehicleCountRow>(sql`
    with inserted as (
      insert into gate_passage (gate_id, lot_id, closed_at, armed_at)
      values (${entry.gate.id}, ${entry.gate.lotId}, ${entry.closedAt.toISOString()}, ${entry.armedAt?.toISOString() ?? null})
      returning lot_id
    )
    update parking_lot
    set vehicle_count = greatest(parking_lot.vehicle_count + ${entry.vehicleCountChange}, 0)
    from inserted
    where parking_lot.id = inserted.lot_id
    returning parking_lot.vehicle_count`);
  const row = rows[0];
  if (row === undefined) {
    throw new Error('The passage did not update any parking lot.');
  }
  return row.vehicle_count;
}

// The lot lock comes first, as in countVehicle: two batches inserting the same ids in opposite order would otherwise deadlock on the unique index.
// The unique (gate_id, replay_id) index drops a passage already recorded; the counter moves once per row actually inserted.
async function countReplayedVehicles(tx: Transaction, entry: ReplayEntry): Promise<RecordedReplay> {
  await lockParkingLot(tx, entry.gate.lotId);
  const row = await insertReplayedPassages(tx, entry);
  if (row === undefined) {
    throw new Error('The replay did not update any parking lot.');
  }
  return { counted: row.counted, duplicates: entry.passages.length - row.counted, vehicleCount: row.vehicle_count };
}

async function insertReplayedPassages(tx: Transaction, entry: ReplayEntry): Promise<ReplayRow | undefined> {
  const rows = await tx.execute<ReplayRow>(sql`
    with inserted as (
      insert into gate_passage (gate_id, lot_id, closed_at, replay_id)
      values ${sql.join(replayValues(entry), sql`, `)}
      on conflict (gate_id, replay_id) do nothing
      returning id
    )
    update parking_lot
    set vehicle_count = greatest(parking_lot.vehicle_count + ${entry.vehicleCountChange} * (select count(*) from inserted), 0)
    where parking_lot.id = ${entry.gate.lotId}
    returning parking_lot.vehicle_count, (select count(*) from inserted)::int as counted`);
  return rows[0];
}

function replayValues({ gate, passages }: ReplayEntry): SQL[] {
  return passages.map((passage) => sql`(${gate.id}, ${gate.lotId}, ${passage.closedAt.toISOString()}, ${passage.id}::uuid)`);
}

async function confirmOpening(tx: Transaction, entry: PassageEntry): Promise<string | null> {
  if (entry.confirmableOpenings === null) {
    return null;
  }
  const confirmed = await confirmOldestOpening(tx, entry, entry.confirmableOpenings);
  if (confirmed === undefined) {
    return null;
  }
  await occupySpot(tx, confirmed.assigned_spot_id);
  await logLoopClosed(tx, entry, confirmed);
  return confirmed.id;
}

// At the instant the gate reported, never before the opening it closes: a gate clock behind the database must not predate the visit.
async function logLoopClosed(tx: Transaction, { gate }: PassageEntry, confirmed: ConfirmedSessionRow): Promise<void> {
  await appendSessionEvent(tx, {
    sessionId: confirmed.id,
    lotId: gate.lotId,
    occurredAt: sql`greatest((select entry_confirmed_at from parking_session where id = ${confirmed.id}), ${confirmed.issued_at}::timestamptz)`,
    event: { kind: 'ENTRY_LOOP_CLOSED', payload: { gateId: gate.id } },
  });
}

// The oldest opening wins; the parking_lot row lock taken by countVehicle serialises closures per lot, so it must run first.
// entry_confirmed_at keeps the gate's raw instant; only the logged event is held to the opening's issued_at (decision 024 for the entry).
async function confirmOldestOpening(tx: Transaction, entry: PassageEntry, window: OpeningWindow): Promise<ConfirmedSessionRow | undefined> {
  const rows = await tx.execute<ConfirmedSessionRow>(sql`
    with matched_opening as (
      select s.id as session_id, c.issued_at
      from gate_command c
      join parking_session s on s.id = c.session_id
      where c.gate_id = ${entry.gate.id} and c.kind = 'OPEN' and s.state = 'CREATED'
        and ${isWithinOpeningWindow(sql`c.issued_at`, window)}
      order by c.issued_at, c.id
      limit 1
      for update of s
    )
    update parking_session
    set state = 'ENTRY_CONFIRMED', entry_confirmed_at = ${entry.closedAt.toISOString()}
    from matched_opening
    where parking_session.id = matched_opening.session_id and parking_session.state = 'CREATED'
    returning parking_session.id, parking_session.assigned_spot_id, matched_opening.issued_at::text as issued_at`);
  return rows[0];
}

async function attachExitPassage(tx: Transaction, entry: PassageEntry): Promise<string | null> {
  if (entry.attachableOpenings === null) {
    return null;
  }
  const exitedSessionId = await attachOldestExitOpening(tx, entry, entry.attachableOpenings);
  if (exitedSessionId === null) {
    return null;
  }
  await logExitLoopClosed(tx, entry, exitedSessionId);
  return exitedSessionId;
}

// At exit_passage_at: the instant the gate reported, never before the opening it closes.
async function logExitLoopClosed(tx: Transaction, { gate }: PassageEntry, sessionId: string): Promise<void> {
  await appendSessionEvent(tx, {
    sessionId,
    lotId: gate.lotId,
    occurredAt: 'exit_passage_at',
    event: { kind: 'EXIT_LOOP_CLOSED', payload: { gateId: gate.id } },
  });
}

// The oldest exit opening whose session is still unattached wins; like confirmOpening it runs after countVehicle took the lot lock.
// A gate clock reset behind the database must not date the exit before the opening it answers (decision 024).
async function attachOldestExitOpening(tx: Transaction, entry: PassageEntry, window: OpeningWindow): Promise<string | null> {
  const rows = await tx.execute<{ readonly id: string }>(sql`
    with matched_opening as (
      select s.id as session_id, c.issued_at
      from gate_command c
      join parking_session s on s.id = c.session_id
      where c.gate_id = ${entry.gate.id} and c.kind = 'OPEN' and s.state in ('CLOSED_PAID', 'CLOSED_CAPTURE_PENDING') and s.exit_passage_at is null
        and ${isWithinOpeningWindow(sql`c.issued_at`, window)}
      order by c.issued_at, c.id
      limit 1
      for update of s
    )
    update parking_session
    set exit_passage_at = greatest(${entry.closedAt.toISOString()}::timestamptz, matched_opening.issued_at)
    from matched_opening
    where parking_session.id = matched_opening.session_id and parking_session.exit_passage_at is null
    returning parking_session.id`);
  return rows[0]?.id ?? null;
}

async function occupySpot(tx: Transaction, spotId: string): Promise<void> {
  await tx.execute(sql`
    update spot set state = 'OCCUPIED', state_changed_at = now()
    where id = ${spotId} and state = 'ASSIGNED'`);
}
