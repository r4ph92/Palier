import { sql } from 'drizzle-orm';
import type { OpenedSession } from '../../domain/entries/ParkingSessionRepository.ts';
import { EntryRefusedError } from '../../domain/entries/EntryRefusedError.ts';
import { hasRoomForAnotherVehicle } from '../../domain/occupancy/hasRoomForAnotherVehicle.ts';
import type { Clock } from '../../domain/time/Clock.ts';
import { WebEntryRefusedError } from '../../domain/webEntries/WebEntryRefusedError.ts';
import type { WebSessionDraft, WebSessionOpening, WebSessionRepository } from '../../domain/webEntries/WebSessionRepository.ts';
import { activeSessionOf } from './activeSessionStates.ts';
import { admissionRefusalOf } from './admissionRefusal.ts';
import { cancelAdmission } from './cancelAdmission.ts';
import type { Database, Transaction } from './database.ts';
import { logScan } from './entryEvents.ts';
import { inLotLock, type LockedParkingLot } from './lockParkingLot.ts';
import { readLotOccupancy } from './lotOccupancy.ts';
import { parkingSession } from './schema.ts';
import { ASSIGNED_TO_ENTRY, claimFirstFittingSpot, type AssignedSpotRow } from './spotClaim.ts';
import { spotOf, type SpotLabelRow } from './spotLabel.ts';

// A visitor declares no need: any spot the app would give a standard vehicle fits.
const NO_NEEDS = { isElectric: false, hasAccessiblePermit: false, isOversize: false };

interface PaidSessionRow extends SpotLabelRow {
  readonly id: string;
  readonly is_active: boolean;
}

export class PostgresWebSessionRepository implements WebSessionRepository {
  readonly #database: Database;
  readonly #clock: Clock;

  constructor(database: Database, clock: Clock) {
    this.#database = database;
    this.#clock = clock;
  }

  async openOrReplay(draft: WebSessionDraft): Promise<WebSessionOpening | null> {
    try {
      return await inLotLock(this.#database, draft.lotId, (tx, lot) => openUnderLotLock(tx, draft, lot));
    } catch (error) {
      throw admissionRefusalOf(error, draft.lotId);
    }
  }

  async cancel(sessionId: string): Promise<void> {
    await cancelAdmission(this.#database, sessionId, this.#clock());
  }
}

// Under the lot lock, a second request with the same payment waits for the first and then finds its session.
async function openUnderLotLock(tx: Transaction, draft: WebSessionDraft, lot: LockedParkingLot | undefined): Promise<WebSessionOpening | null> {
  const paid = await readSessionOfPayment(tx, draft.paymentIntentId);
  if (paid !== undefined) {
    return replayOf(paid);
  }
  if (lot?.isOnline === false) {
    throw new EntryRefusedError('LOT_NOT_IN_SERVICE');
  }
  const session = await openSession(tx, draft);
  return session === null ? null : { kind: 'opened', session };
}

// A payment opens one session at most: once that session ended, its hold is being released and can never pay another entry.
function replayOf(paid: PaidSessionRow): WebSessionOpening {
  if (!paid.is_active) {
    throw new WebEntryRefusedError('PAYMENT_NOT_AUTHORIZED');
  }
  return { kind: 'replayed', session: { id: paid.id, spot: spotOf(paid) } };
}

async function readSessionOfPayment(tx: Transaction, paymentIntentId: string): Promise<PaidSessionRow | undefined> {
  const rows = await tx.execute<PaidSessionRow>(sql`
    select ps.id, ${activeSessionOf('ps')} as is_active, spot.number, aisle.code as aisle_code, level.code as level_code
    from parking_session ps
    join spot on spot.id = ps.assigned_spot_id
    join aisle on aisle.id = spot.aisle_id
    join level on level.id = aisle.level_id
    where ps.payment_intent_id = ${paymentIntentId} and ps.identity_kind = 'WEB'`);
  return rows[0];
}

async function openSession(tx: Transaction, draft: WebSessionDraft): Promise<OpenedSession | null> {
  const occupancy = await readLotOccupancy(tx, draft.lotId);
  if (occupancy === undefined || !hasRoomForAnotherVehicle(occupancy)) {
    return null;
  }
  const assigned = await claimFirstFittingSpot(tx, { lotId: draft.lotId, needs: NO_NEEDS, target: ASSIGNED_TO_ENTRY });
  return assigned === undefined ? null : insertSession(tx, draft, assigned);
}

async function insertSession(tx: Transaction, draft: WebSessionDraft, assigned: AssignedSpotRow): Promise<OpenedSession> {
  const [session] = await tx.insert(parkingSession).values(sessionValues(draft, assigned.id)).returning({ id: parkingSession.id });
  if (session === undefined) {
    throw new Error('The web parking session was not created.');
  }
  await logScan(tx, { sessionId: session.id, draft: { ...draft, plate: null }, assigned });
  return { id: session.id, spot: spotOf(assigned) };
}

function sessionValues(draft: WebSessionDraft, assignedSpotId: string): typeof parkingSession.$inferInsert {
  return {
    identityKind: 'WEB',
    lotId: draft.lotId,
    assignedSpotId,
    entryGateId: draft.entryGateId,
    paymentIntentId: draft.paymentIntentId,
    stripeCustomerId: draft.customerId,
    webTokenHash: draft.webTokenHash,
    authorizedCents: draft.authorizedCents,
    cardLast4: draft.cardLast4,
    pricingIncrementCents: draft.pricing.incrementCents,
    pricingIncrementMinutes: draft.pricing.incrementMinutes,
    pricingDailyCapCents: draft.pricing.dailyCapCents,
  };
}
