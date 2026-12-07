import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import type { DashboardLotMap, DashboardMapAisle } from '@palier/shared-types';
import type { FastifyInstance } from 'fastify';
import { GARAGE_ROY_ID } from '../../src/seed/fixtures/garageRoy.ts';
import { AISLE_A_ID, EXIT_LANE_ID, PARKING_DEMO_ID } from '../../src/seed/fixtures/parkingDemo.ts';
import { pierre, sophie } from './fakes/dashboardFixtures.ts';
import { dashboardCookieFor, startDashboardServer, writeHeader } from './fakes/dashboardServer.ts';
import type { FakeLevelRemovalRepository } from './fakes/fakeLevelRemovalRepository.ts';
import type { FakeLotMapRepository } from './fakes/fakeLotMapRepository.ts';
import type { FakeLotStore } from './fakes/fakeLotSetupRepository.ts';

const LOT_NOT_FOUND = { statusCode: 404, error: 'LOT_NOT_FOUND', message: 'No such lot.' };
const REMOVALS_PER_WINDOW = 30;
const TEN_MINUTES_IN_SECONDS = 600;
const AISLE_C = { code: 'C', beaconMinor: 3, rectangle: { x: 0, y: 0, width: 100, height: 40 } };

describe('DELETE /v1/dashboard/lots/:id/levels/:levelId', () => {
  let server: FastifyInstance;
  let lotMaps: FakeLotMapRepository;
  let levelRemovals: FakeLevelRemovalRepository;
  let lots: FakeLotStore;

  afterEach(() => server.close());

  function start(): void {
    const started = startDashboardServer();
    server = started.server;
    lotMaps = started.lotMaps;
    levelRemovals = started.levelRemovals;
    lots = started.lots;
  }

  interface MapWrite {
    readonly method: 'POST' | 'DELETE';
    readonly path: string;
    readonly payload?: object;
  }

  async function send(user: typeof sophie, { method, path, payload }: MapWrite) {
    const cookies = await dashboardCookieFor(server, user);
    return server.inject({ method, url: `/v1/dashboard/lots/${path}`, cookies, headers: writeHeader, ...(payload === undefined ? {} : { payload }) });
  }

  function removeLevel(user: typeof sophie, lotId: string, levelId: string) {
    return send(user, { method: 'DELETE', path: `${lotId}/levels/${levelId}` });
  }

  async function addLevel(user: typeof sophie, lotId: string, code: string): Promise<DashboardLotMap> {
    return (await send(user, { method: 'POST', path: `${lotId}/levels`, payload: { code } })).json<DashboardLotMap>();
  }

  // Parking Démo with P2 added after P1, aisle C on P2.
  async function demoWithP2(): Promise<{ readonly p1: string; readonly p2: string }> {
    const map = await addLevel(sophie, PARKING_DEMO_ID, 'P2');
    const [p1, p2] = map.levels.map(({ id }) => id);
    await send(sophie, { method: 'POST', path: `${PARKING_DEMO_ID}/levels/${p2 ?? ''}/aisles`, payload: AISLE_C });
    return { p1: p1 ?? '', p2: p2 ?? '' };
  }

  function exitLaneOf(map: DashboardLotMap): { readonly level: string; readonly aisle: DashboardMapAisle } | undefined {
    const level = map.levels.find(({ aisles }) => aisles.some(({ isExitLane }) => isExitLane));
    const aisle = level?.aisles.find(({ isExitLane }) => isExitLane);
    return level === undefined || aisle === undefined ? undefined : { level: level.code, aisle };
  }

  it('removes P2 with aisle C and answers the map without them, P1 still first', async () => {
    start();
    const { p2 } = await demoWithP2();

    const response = await removeLevel(sophie, PARKING_DEMO_ID, p2);

    expect(response.statusCode).toBe(200);
    const map = response.json<DashboardLotMap>();
    expect(map.levels.map(({ code, displayOrder }) => ({ code, displayOrder }))).toEqual([{ code: 'P1', displayOrder: 1 }]);
    expect(map.levels.flatMap(({ aisles }) => aisles).map(({ code }) => code)).not.toContain('C');
  });

  it('moves the exit lane, same id and minor 0, to P2 when P1 is removed, and P2 becomes first', async () => {
    start();
    const { p1 } = await demoWithP2();

    const map = (await removeLevel(sophie, PARKING_DEMO_ID, p1)).json<DashboardLotMap>();

    expect(map.levels.map(({ code, displayOrder }) => ({ code, displayOrder }))).toEqual([{ code: 'P2', displayOrder: 1 }]);
    expect(exitLaneOf(map)).toMatchObject({ level: 'P2', aisle: { id: EXIT_LANE_ID, beaconMinor: 0 } });
    expect(map.levels.flatMap(({ aisles }) => aisles).map(({ id }) => id)).not.toContain(AISLE_A_ID);
  });

  it('refuses while an aisle of P2 is in use, and P2 stays', async () => {
    start();
    const { p2 } = await demoWithP2();
    levelRemovals.levelsInUse.add(p2);

    const response = await removeLevel(sophie, PARKING_DEMO_ID, p2);

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ statusCode: 409, error: 'LEVEL_IN_USE', message: 'Level in use; try again after the vehicle leaves.' });
    expect(lotMaps.levels.map(({ id }) => id)).toContain(p2);
  });

  it('refuses the only level of online Parking Démo, and P1 stays with the exit lane', async () => {
    start();
    const [p1] = lotMaps.levels.filter(({ lotId }) => lotId === PARKING_DEMO_ID);

    const response = await removeLevel(sophie, PARKING_DEMO_ID, p1?.id ?? '');

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ statusCode: 409, error: 'ONLINE_LOT_KEEPS_A_LEVEL', message: 'An online lot keeps at least one level.' });
    expect(p1?.aisles.map(({ id }) => id)).toContain(EXIT_LANE_ID);
  });

  it('leaves offline Garage Roy with no level and no exit lane, and the exit lane comes back with minor 0 when P1 is added again', async () => {
    start();
    expect(lots.byId(GARAGE_ROY_ID)?.isOnline).toBe(false);
    const [p1] = (await addLevel(pierre, GARAGE_ROY_ID, 'P1')).levels;

    const emptied = (await removeLevel(pierre, GARAGE_ROY_ID, p1?.id ?? '')).json<DashboardLotMap>();
    const readded = await addLevel(pierre, GARAGE_ROY_ID, 'P1');

    expect(emptied.levels).toEqual([]);
    expect(exitLaneOf(readded)).toMatchObject({ level: 'P1', aisle: { beaconMinor: 0 } });
  });

  it("answers Pierre Roy the lot's 404 for Parking Démo's P1 and for a malformed level id, and P1 stays", async () => {
    start();
    const p1 = lotMaps.levels.find(({ lotId }) => lotId === PARKING_DEMO_ID)?.id ?? '';

    for (const levelId of [p1, 'not-a-uuid']) {
      const response = await removeLevel(pierre, PARKING_DEMO_ID, levelId);
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual(LOT_NOT_FOUND);
    }
    expect(lotMaps.levels.map(({ id }) => id)).toContain(p1);
  });

  it('answers LEVEL_NOT_FOUND to a level already removed', async () => {
    start();
    const { p2 } = await demoWithP2();
    await removeLevel(sophie, PARKING_DEMO_ID, p2);

    const again = await removeLevel(sophie, PARKING_DEMO_ID, p2);

    expect(again.json()).toMatchObject({ statusCode: 404, error: 'LEVEL_NOT_FOUND' });
  });

  it('answers LOT_BUSY with Retry-After when the lot lock is held', async () => {
    start();
    const { p2 } = await demoWithP2();
    lotMaps.busyLots.add(PARKING_DEMO_ID);

    const response = await removeLevel(sophie, PARKING_DEMO_ID, p2);

    expect(response.statusCode).toBe(503);
    expect(response.headers['retry-after']).toBeDefined();
  });

  it('refuses without the write header or without a session', async () => {
    start();
    const url = `/v1/dashboard/lots/${PARKING_DEMO_ID}/levels/${randomUUID()}`;
    const cookies = await dashboardCookieFor(server, sophie);

    expect((await server.inject({ method: 'DELETE', url, cookies })).statusCode).toBe(403);
    expect((await server.inject({ method: 'DELETE', url, headers: writeHeader })).statusCode).toBe(401);
  });

  it('refuses the 31st removal in 10 minutes with 429 and Retry-After', async () => {
    start();
    const cookies = await dashboardCookieFor(server, sophie);
    const url = () => `/v1/dashboard/lots/${PARKING_DEMO_ID}/levels/${randomUUID()}`;
    for (let removal = 0; removal < REMOVALS_PER_WINDOW; removal += 1) {
      await server.inject({ method: 'DELETE', url: url(), cookies, headers: writeHeader });
    }

    const refused = await server.inject({ method: 'DELETE', url: url(), cookies, headers: writeHeader });

    expect(refused.statusCode).toBe(429);
    expect(refused.headers['retry-after']).toBe(String(TEN_MINUTES_IN_SECONDS));
    expect(refused.json()).toMatchObject({ error: 'TOO_MANY_LEVEL_REMOVALS' });
  });
});
