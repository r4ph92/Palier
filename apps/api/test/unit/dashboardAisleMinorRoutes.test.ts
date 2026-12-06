import { afterEach, describe, expect, it } from 'vitest';
import type { DashboardLotMap } from '@palier/shared-types';
import type { FastifyInstance } from 'fastify';
import { AISLE_A_ID, AISLE_B_ID, EXIT_LANE_ID, PARKING_DEMO_ID } from '../../src/seed/fixtures/parkingDemo.ts';
import { pierre, sophie } from './fakes/dashboardFixtures.ts';
import { dashboardCookieFor, startDashboardServer, writeHeader } from './fakes/dashboardServer.ts';
import type { FakeAisleMinorRepository } from './fakes/fakeAisleMinorRepository.ts';
import type { FakeLotMapRepository } from './fakes/fakeLotMapRepository.ts';

const LOT_NOT_FOUND = { statusCode: 404, error: 'LOT_NOT_FOUND', message: 'No such lot.' };
const CHANGES_PER_WINDOW = 30;
const TEN_MINUTES_IN_SECONDS = 600;

describe('PUT /v1/dashboard/lots/:id/aisles/:aisleId/beacon-minor', () => {
  let server: FastifyInstance;
  let lotMaps: FakeLotMapRepository;
  let aisleMinors: FakeAisleMinorRepository;

  afterEach(() => server.close());

  function start(): void {
    const started = startDashboardServer();
    server = started.server;
    lotMaps = started.lotMaps;
    aisleMinors = started.aisleMinors;
  }

  async function changeMinor(user: typeof sophie, target: { aisleId?: string; payload?: object } = {}) {
    return changeMinorSignedIn(await dashboardCookieFor(server, user), target);
  }

  function changeMinorSignedIn(cookies: Record<string, string>, { aisleId = AISLE_A_ID, payload = { beaconMinor: 7 } as object } = {}) {
    return server.inject({ method: 'PUT', url: `/v1/dashboard/lots/${PARKING_DEMO_ID}/aisles/${aisleId}/beacon-minor`, cookies, headers: writeHeader, payload });
  }

  function storedMinorOf(aisleId: string): number | undefined {
    return lotMaps.levels.flatMap(({ aisles }) => aisles).find(({ id }) => id === aisleId)?.beaconMinor;
  }

  function minorShownFor(map: DashboardLotMap, aisleId: string): number | undefined {
    return map.levels.flatMap(({ aisles }) => aisles).find(({ id }) => id === aisleId)?.beaconMinor;
  }

  it("changes aisle A's minor from 1 to 7 and answers the map that shows it", async () => {
    start();

    const response = await changeMinor(sophie);

    expect(response.statusCode).toBe(200);
    expect(minorShownFor(response.json(), AISLE_A_ID)).toBe(7);
    expect(storedMinorOf(AISLE_A_ID)).toBe(7);
  });

  it("frees minor 1 once A moved to 7, so a new aisle C takes it", async () => {
    start();
    await changeMinor(sophie);
    const levelId = lotMaps.levels.find(({ lotId }) => lotId === PARKING_DEMO_ID)?.id ?? '';
    const cookies = await dashboardCookieFor(server, sophie);
    const aisleC = { code: 'C', beaconMinor: 1, rectangle: { x: 0, y: 100, width: 100, height: 40 } };

    const added = await server.inject({ method: 'POST', url: `/v1/dashboard/lots/${PARKING_DEMO_ID}/levels/${levelId}/aisles`, cookies, headers: writeHeader, payload: aisleC });

    expect(added.statusCode).toBe(200);
  });

  it('refuses while a vehicle is between the entry gate and its spot, and A keeps minor 1', async () => {
    start();
    aisleMinors.enteringLots.add(PARKING_DEMO_ID);

    const response = await changeMinor(sophie);

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: 'VEHICLE_ENTERING' });
    expect(storedMinorOf(AISLE_A_ID)).toBe(1);
  });

  it("refuses B's minor 2 for A with AISLE_MINOR_TAKEN, and A keeps minor 1", async () => {
    start();

    const response = await changeMinor(sophie, { payload: { beaconMinor: 2 } });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: 'AISLE_MINOR_TAKEN' });
    expect(storedMinorOf(AISLE_A_ID)).toBe(1);
    expect(storedMinorOf(AISLE_B_ID)).toBe(2);
  });

  it('accepts A keeping its own minor', async () => {
    start();

    expect((await changeMinor(sophie, { payload: { beaconMinor: 1 } })).statusCode).toBe(200);
  });

  it.each([0, 65_536, 1.5])('refuses minor %p with the shared range code, and A keeps minor 1', async (beaconMinor) => {
    start();

    const response = await changeMinor(sophie, { payload: { beaconMinor } });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: 'AISLE_MINOR_INVALID' });
    expect(storedMinorOf(AISLE_A_ID)).toBe(1);
  });

  it.each([{ beaconMinor: '7' }, { beaconMinor: 7, code: 'Z' }, {}])('refuses the malformed body %j with 400, and A keeps minor 1', async (payload) => {
    start();

    expect((await changeMinor(sophie, { payload })).statusCode).toBe(400);
    expect(storedMinorOf(AISLE_A_ID)).toBe(1);
  });

  it('refuses a change of the exit lane, which keeps minor 0', async () => {
    start();

    const response = await changeMinor(sophie, { aisleId: EXIT_LANE_ID, payload: { beaconMinor: 9 } });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: 'AISLE_NOT_FOUND' });
    expect(storedMinorOf(EXIT_LANE_ID)).toBe(0);
  });

  it("answers Pierre Roy the lot's 404 for Parking Démo's aisle A and for a malformed aisle id, and A keeps minor 1", async () => {
    start();

    for (const aisleId of [AISLE_A_ID, 'not-a-uuid']) {
      const response = await changeMinor(pierre, { aisleId });
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual(LOT_NOT_FOUND);
    }
    expect(storedMinorOf(AISLE_A_ID)).toBe(1);
  });

  it('answers LOT_BUSY with Retry-After when the lot lock is held', async () => {
    start();
    lotMaps.busyLots.add(PARKING_DEMO_ID);

    const response = await changeMinor(sophie);

    expect(response.statusCode).toBe(503);
    expect(response.headers['retry-after']).toBeDefined();
    expect(storedMinorOf(AISLE_A_ID)).toBe(1);
  });

  it('refuses without the write header or without a session', async () => {
    start();
    const url = `/v1/dashboard/lots/${PARKING_DEMO_ID}/aisles/${AISLE_A_ID}/beacon-minor`;
    const cookies = await dashboardCookieFor(server, sophie);

    expect((await server.inject({ method: 'PUT', url, cookies, payload: { beaconMinor: 7 } })).statusCode).toBe(403);
    expect((await server.inject({ method: 'PUT', url, headers: writeHeader, payload: { beaconMinor: 7 } })).statusCode).toBe(401);
    expect(storedMinorOf(AISLE_A_ID)).toBe(1);
  });

  it('refuses the 31st change in 10 minutes with 429 and Retry-After', async () => {
    start();
    const cookies = await dashboardCookieFor(server, sophie);
    for (let change = 0; change < CHANGES_PER_WINDOW; change += 1) {
      await changeMinorSignedIn(cookies, { payload: { beaconMinor: 10 + change } });
    }

    const refused = await changeMinorSignedIn(cookies);

    expect(refused.statusCode).toBe(429);
    expect(refused.headers['retry-after']).toBe(String(TEN_MINUTES_IN_SECONDS));
    expect(refused.json()).toMatchObject({ error: 'TOO_MANY_MINOR_CHANGES' });
  });
});
