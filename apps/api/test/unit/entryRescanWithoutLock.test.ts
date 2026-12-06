import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { gateQrLink } from '../../src/domain/entries/gateToken.ts';
import type { SessionDraft } from '../../src/domain/entries/ParkingSessionRepository.ts';
import { PostgresParkingSessionRepository } from '../../src/infrastructure/postgres/PostgresParkingSessionRepository.ts';
import { configureServer } from './configureServer.ts';
import { ACCEPTED_DEMO_TARIFF, ENTREE_DEMO_SECRET, entreeDemoGate, fakeSessionId } from './fakes/entryFakes.ts';
import { entreeDemo } from './fakes/gateFixtures.ts';
import { readyDriver } from './fakes/readyDriver.ts';
import { PARKING_DEMO_OCCUPANCY_ROW, ScriptedSql } from './fakes/scriptedSql.ts';

const JULIE_ID = '00000000-0000-4000-8000-000000000501';
const MARC_ID = '00000000-0000-4000-8000-000000000502';
const JULIE_SESSION_ID = '00000000-0000-4000-8000-000000000951';
const MARC_SESSION_ID = '00000000-0000-4000-8000-000000000952';
const JULIE_NEW_SESSION_ID = '00000000-0000-4000-8000-000000000953';
const WINDOW = { withinMilliseconds: 60_000 };
const NOW = new Date('2026-12-06T18:00:00Z');
const JULIE_SPOT = { number: 'A-1', levelCode: 'P1', aisleCode: 'A' };
const LOCK_STATEMENTS = ['limit-lock-wait', 'lock-lot'] as const;

function scanOf(driverId: string): SessionDraft {
  return {
    driverId,
    now: NOW,
    vehicleId: '00000000-0000-4000-8000-000000000601',
    plate: 'ABC 123',
    needs: { isElectric: false, hasAccessiblePermit: false, isOversize: false },
    lotId: entreeDemo.lotId,
    entryGateId: entreeDemo.id,
    authorizedCents: 2500,
    pricing: { incrementCents: 75, incrementMinutes: 15, dailyCapCents: 2500 },
    cardLast4: '4242',
  };
}

function julieSessionRow(state: string) {
  return { id: JULIE_SESSION_ID, lot_id: entreeDemo.lotId, entry_gate_id: entreeDemo.id, state, is_within_opening_window: true, number: 'A-1', aisle_code: 'A', level_code: 'P1' };
}

function scan(scripted: ScriptedSql, driverId: string = JULIE_ID) {
  return new PostgresParkingSessionRepository(scripted.database(), WINDOW, () => NOW).openOrReplay(scanOf(driverId));
}

function withFreeSpotA2(scripted: ScriptedSql, sessionId: string): ScriptedSql {
  const freeA2 = { id: 'spot-A-2', number: 'A-2', level_order: 1, aisle_code: 'A', distance_to_exit: 2, needs_check: false, is_ev: false, is_accessible: false, is_oversize: false };
  return scripted
    .answer('read-lot-occupancy', [PARKING_DEMO_OCCUPANCY_ROW])
    .answer('read-free-spots', [freeA2])
    .answer('claim-spot', [{ id: 'spot-A-2', number: 'A-2', aisle_code: 'A', level_code: 'P1' }])
    .answer('insert-session', [{ id: sessionId }]);
}

function tookTheLotLock(scripted: ScriptedSql): boolean {
  return scripted.labels().some((label) => (LOCK_STATEMENTS as readonly string[]).includes(label)) || scripted.isolationLevels.length > 0;
}

describe('Julie rescans Entrée Démo while her entry is opening (story #227)', () => {
  it('gets her same session and spot back, with no new session and no event', async () => {
    const scripted = new ScriptedSql().answer('read-active-session', [julieSessionRow('CREATED')]);

    expect(await scan(scripted)).toEqual({ kind: 'replayed', session: { id: JULIE_SESSION_ID, spot: JULIE_SPOT } });
    expect(scripted.count('insert-session')).toBe(0);
    expect(scripted.count('append-session-event')).toBe(0);
  });

  it('is answered by one read on the shared connection, asking for no lock and opening no transaction', async () => {
    const scripted = new ScriptedSql().answer('read-active-session', [julieSessionRow('CREATED')]);

    await scan(scripted);

    expect(scripted.labels()).toEqual(['read-active-session']);
    expect(scripted.statement('read-active-session')?.onTransaction).toBe(false);
    expect(tookTheLotLock(scripted)).toBe(false);
  });

  it('answers 100 parallel rescans with the same session and spot, none of them locking the lot', async () => {
    const rows = Array.from({ length: 100 }, () => [julieSessionRow('CREATED')]);
    const scripted = new ScriptedSql().answer('read-active-session', ...rows);

    const openings = await Promise.all(rows.map(() => scan(scripted)));

    expect(new Set(openings.map((opening) => JSON.stringify(opening)))).toEqual(new Set([JSON.stringify({ kind: 'replayed', session: { id: JULIE_SESSION_ID, spot: JULIE_SPOT } })]));
    expect(tookTheLotLock(scripted)).toBe(false);
  });

  it('still gets her entry on a lot put offline since, without reading the lot', async () => {
    const scripted = new ScriptedSql()
      .answer('read-active-session', [julieSessionRow('CREATED')])
      .answer('lock-lot', [{ id: entreeDemo.lotId, name: 'Parking Démo', is_online: false, capacity: 40, vehicle_count: 3, hold_quota: 4 }]);

    expect(await scan(scripted)).toMatchObject({ kind: 'replayed', session: { id: JULIE_SESSION_ID } });
    expect(scripted.count('lock-lot')).toBe(0);
  });
});

describe('a scan the lock-free read cannot answer (story #227)', () => {
  it('waits for the lot lock when her first scan is not committed yet, then gets that entry back', async () => {
    const scripted = new ScriptedSql().answer('read-active-session', [], [julieSessionRow('CREATED')]);

    expect(await scan(scripted)).toMatchObject({ kind: 'replayed', session: { id: JULIE_SESSION_ID } });
    expect(scripted.labels()).toEqual(['read-active-session', ...LOCK_STATEMENTS, 'read-active-session']);
    expect(scripted.count('insert-session')).toBe(0);
  });

  it('refuses « Vous avez déjà une entrée en cours » under the lock once her entry loop has closed, changing no spot', async () => {
    const confirmed = julieSessionRow('ENTRY_CONFIRMED');
    const scripted = new ScriptedSql().answer('read-active-session', [confirmed], [confirmed]);

    await expect(scan(scripted)).rejects.toMatchObject({ reason: 'ALREADY_INSIDE' });
    expect(scripted.labels()).toEqual(['read-active-session', ...LOCK_STATEMENTS, 'read-active-session']);
    expect(scripted.count('claim-spot')).toBe(0);
  });

  it('opens a new session under the lock after her entry was cancelled', async () => {
    const scripted = withFreeSpotA2(new ScriptedSql(), JULIE_NEW_SESSION_ID);

    expect(await scan(scripted)).toMatchObject({ kind: 'opened', session: { id: JULIE_NEW_SESSION_ID } });
    expect(tookTheLotLock(scripted)).toBe(true);
  });

  it('gives Marc, scanning the same QR, his own entry on another spot, reading only his sessions', async () => {
    const scripted = withFreeSpotA2(new ScriptedSql(), MARC_SESSION_ID);

    expect(await scan(scripted, MARC_ID)).toEqual({ kind: 'opened', session: { id: MARC_SESSION_ID, spot: { number: 'A-2', levelCode: 'P1', aisleCode: 'A' } } });
    expect(scripted.statementsOf('read-active-session').map(({ params }) => params[0])).toEqual([MARC_ID, MARC_ID]);
  });
});

describe('ten rescans, then a cancelled entry, and the entry limit (story #227)', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  it('opens a new entry with a spot instead of refusing too many attempts', async () => {
    const configured = configureServer();
    server = configured.server;
    const headers = await readyDriver(configured.driverRepository, configured.vehicleRepository);
    const payload = { qrContent: gateQrLink(entreeDemoGate.id, ENTREE_DEMO_SECRET), tariff: ACCEPTED_DEMO_TARIFF };
    const enter = () => server.inject({ method: 'POST', url: '/v1/entries', headers, payload });
    await enter();
    for (let rescan = 0; rescan < 10; rescan += 1) {
      await enter();
    }
    configured.entries.sessions.cancelIfCreated(fakeSessionId(1));

    const fresh = await enter();

    expect(fresh.statusCode).toBe(201);
    expect(fresh.json()).toMatchObject({ sessionId: fakeSessionId(2), spot: expect.any(Object) });
  });
});
