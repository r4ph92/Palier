import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import type { DashboardLotMap } from '@palier/shared-types';
import type { FastifyInstance } from 'fastify';
import { AISLE_B_ID, EXIT_LANE_ID, PARKING_DEMO_ID } from '../../src/seed/fixtures/parkingDemo.ts';
import { pierre, sophie } from './fakes/dashboardFixtures.ts';
import { dashboardCookieFor, startDashboardServer, writeHeader } from './fakes/dashboardServer.ts';
import type { FakeAisleRemovalRepository } from './fakes/fakeAisleRemovalRepository.ts';
import type { FakeLotMapRepository } from './fakes/fakeLotMapRepository.ts';

const LOT_NOT_FOUND = { statusCode: 404, error: 'LOT_NOT_FOUND', message: 'No such lot.' };
const REMOVALS_PER_WINDOW = 30;
const TEN_MINUTES_IN_SECONDS = 600;
const NEW_AISLE_B = { code: 'B', beaconMinor: 2, rectangle: { x: 0, y: 100, width: 100, height: 40 } };

describe('DELETE /v1/dashboard/lots/:id/aisles/:aisleId', () => {
  let server: FastifyInstance;
  let lotMaps: FakeLotMapRepository;
  let aisleRemovals: FakeAisleRemovalRepository;

  afterEach(() => server.close());

  function start(): void {
    const started = startDashboardServer();
    server = started.server;
    lotMaps = started.lotMaps;
    aisleRemovals = started.aisleRemovals;
  }

  async function removeAisle(user: typeof sophie, aisleId: string = AISLE_B_ID) {
    return removeAisleSignedIn(await dashboardCookieFor(server, user), aisleId);
  }

  function removeAisleSignedIn(cookies: Record<string, string>, aisleId: string = AISLE_B_ID) {
    return server.inject({ method: 'DELETE', url: `/v1/dashboard/lots/${PARKING_DEMO_ID}/aisles/${aisleId}`, cookies, headers: writeHeader });
  }

  function storedAisleIds(): string[] {
    return lotMaps.levels.flatMap(({ aisles }) => aisles).map(({ id }) => id);
  }

  function aisleIdsShown(map: DashboardLotMap): string[] {
    return map.levels.flatMap(({ aisles }) => aisles).map(({ id }) => id);
  }

  function demoLevelId(): string {
    return lotMaps.levels.find(({ lotId }) => lotId === PARKING_DEMO_ID)?.id ?? '';
  }

  it('removes aisle B and answers the map without it, the map the plan, the aisle list and the beacon table read', async () => {
    start();

    const response = await removeAisle(sophie);

    expect(response.statusCode).toBe(200);
    expect(aisleIdsShown(response.json())).not.toContain(AISLE_B_ID);
    expect(storedAisleIds()).not.toContain(AISLE_B_ID);
  });

  it('frees code B and minor 2 once B is removed, so a new aisle B with minor 2 on P1 is accepted', async () => {
    start();
    await removeAisle(sophie);
    const cookies = await dashboardCookieFor(server, sophie);

    const added = await server.inject({ method: 'POST', url: `/v1/dashboard/lots/${PARKING_DEMO_ID}/levels/${demoLevelId()}/aisles`, cookies, headers: writeHeader, payload: NEW_AISLE_B });

    expect(added.statusCode).toBe(200);
  });

  it('answers AISLE_NOT_FOUND to a minor change or an edit of the removed aisle', async () => {
    start();
    await removeAisle(sophie);
    const cookies = await dashboardCookieFor(server, sophie);
    const url = `/v1/dashboard/lots/${PARKING_DEMO_ID}/aisles/${AISLE_B_ID}`;

    const minor = await server.inject({ method: 'PUT', url: `${url}/beacon-minor`, cookies, headers: writeHeader, payload: { beaconMinor: 9 } });
    const edit = await server.inject({ method: 'PUT', url, cookies, headers: writeHeader, payload: { code: 'B', rectangle: NEW_AISLE_B.rectangle } });

    expect(minor.json()).toMatchObject({ statusCode: 404, error: 'AISLE_NOT_FOUND' });
    expect(edit.json()).toMatchObject({ statusCode: 404, error: 'AISLE_NOT_FOUND' });
  });

  it('refuses while a spot of B is in use or a driver’s question points at B, and B stays', async () => {
    start();
    aisleRemovals.aislesInUse.add(AISLE_B_ID);

    const response = await removeAisle(sophie);

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ statusCode: 409, error: 'AISLE_IN_USE', message: 'Aisle in use; try again after the vehicle leaves.' });
    expect(storedAisleIds()).toContain(AISLE_B_ID);
  });

  it('refuses the exit lane, which stays with minor 0', async () => {
    start();

    const response = await removeAisle(sophie, EXIT_LANE_ID);

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: 'AISLE_NOT_FOUND' });
    expect(lotMaps.levels.flatMap(({ aisles }) => aisles).find(({ id }) => id === EXIT_LANE_ID)?.beaconMinor).toBe(0);
  });

  it("answers Pierre Roy the lot's 404 for Parking Démo's aisle B and for a malformed aisle id, and B stays", async () => {
    start();

    for (const aisleId of [AISLE_B_ID, 'not-a-uuid']) {
      const response = await removeAisle(pierre, aisleId);
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual(LOT_NOT_FOUND);
    }
    expect(storedAisleIds()).toContain(AISLE_B_ID);
  });

  it('answers LOT_BUSY with Retry-After when the lot lock is held', async () => {
    start();
    lotMaps.busyLots.add(PARKING_DEMO_ID);

    const response = await removeAisle(sophie);

    expect(response.statusCode).toBe(503);
    expect(response.headers['retry-after']).toBeDefined();
    expect(storedAisleIds()).toContain(AISLE_B_ID);
  });

  it('refuses without the write header or without a session', async () => {
    start();
    const url = `/v1/dashboard/lots/${PARKING_DEMO_ID}/aisles/${AISLE_B_ID}`;
    const cookies = await dashboardCookieFor(server, sophie);

    expect((await server.inject({ method: 'DELETE', url, cookies })).statusCode).toBe(403);
    expect((await server.inject({ method: 'DELETE', url, headers: writeHeader })).statusCode).toBe(401);
    expect(storedAisleIds()).toContain(AISLE_B_ID);
  });

  it('refuses the 31st removal in 10 minutes with 429 and Retry-After', async () => {
    start();
    const cookies = await dashboardCookieFor(server, sophie);
    for (let removal = 0; removal < REMOVALS_PER_WINDOW; removal += 1) {
      await removeAisleSignedIn(cookies, randomUUID());
    }

    const refused = await removeAisleSignedIn(cookies);

    expect(refused.statusCode).toBe(429);
    expect(refused.headers['retry-after']).toBe(String(TEN_MINUTES_IN_SECONDS));
    expect(refused.json()).toMatchObject({ error: 'TOO_MANY_AISLE_REMOVALS' });
    expect(storedAisleIds()).toContain(AISLE_B_ID);
  });
});
