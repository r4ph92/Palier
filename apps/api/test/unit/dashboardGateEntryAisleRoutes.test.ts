import { afterEach, describe, expect, it } from 'vitest';
import type { DashboardLotGates } from '@palier/shared-types';
import type { FastifyInstance } from 'fastify';
import { ENTREE_DEMO_ID, ENTREE_ROY_ID, SORTIE_DEMO_ID } from '../../src/seed/fixtures/gates.ts';
import { AISLE_A_ID, AISLE_B_ID, EXIT_LANE_ID, PARKING_DEMO_ID } from '../../src/seed/fixtures/parkingDemo.ts';
import { PARKING_TEST_PALIERS_ID } from '../../src/seed/fixtures/parkingTestPaliers.ts';
import { pierre, sophie } from './fakes/dashboardFixtures.ts';
import { dashboardCookieFor, startDashboardServer, writeHeader } from './fakes/dashboardServer.ts';
import type { FakeLotGateRepository } from './fakes/fakeLotGateRepository.ts';
import type { FakeLotMapRepository } from './fakes/fakeLotMapRepository.ts';
import { lotGateRoutesOf, type LotGateRoutes } from './fakes/lotGateRoutes.ts';
import type { Cookies } from './fakes/lotMapRoutes.ts';

const PALIERS_AISLE_ID = '00000000-0000-4000-8000-000000000499';

describe('PUT /v1/dashboard/lots/:id/gates/:gateId/entry-aisle', () => {
  let server: FastifyInstance;
  let gates: FakeLotGateRepository;
  let lotMaps: FakeLotMapRepository;
  let routes: LotGateRoutes;

  afterEach(() => server.close());

  async function sophieOnParkingDemo(): Promise<Cookies> {
    ({ server, lotGates: gates, lotMaps } = startDashboardServer());
    routes = lotGateRoutesOf(server, PARKING_DEMO_ID);
    return dashboardCookieFor(server, sophie);
  }

  function storedEntryAisleOf(gateId: string): string | null | undefined {
    return gates.gates.find(({ id }) => id === gateId)?.entryAisleId;
  }

  function entryAisleShownFor(body: DashboardLotGates, gateId: string): string | null | undefined {
    return body.gates.find(({ id }) => id === gateId)?.entryAisleId;
  }

  it('lists Entrée Démo opening onto aisle A as seeded, and Sortie Démo onto none', async () => {
    const cookies = await sophieOnParkingDemo();

    const listed = (await routes.readGates(cookies)).json<DashboardLotGates>();

    expect(entryAisleShownFor(listed, ENTREE_DEMO_ID)).toBe(AISLE_A_ID);
    expect(entryAisleShownFor(listed, SORTIE_DEMO_ID)).toBeNull();
  });

  it('sets Entrée Démo onto aisle B and answers the gates that show it', async () => {
    const cookies = await sophieOnParkingDemo();

    const response = await routes.changeEntryAisle(cookies, ENTREE_DEMO_ID, { aisleId: AISLE_B_ID });

    expect(response.statusCode).toBe(200);
    expect(entryAisleShownFor(response.json<DashboardLotGates>(), ENTREE_DEMO_ID)).toBe(AISLE_B_ID);
    expect(storedEntryAisleOf(ENTREE_DEMO_ID)).toBe(AISLE_B_ID);
  });

  it('clears the aisle of Entrée Démo with null', async () => {
    const cookies = await sophieOnParkingDemo();

    const response = await routes.changeEntryAisle(cookies, ENTREE_DEMO_ID, { aisleId: null });

    expect(response.statusCode).toBe(200);
    expect(entryAisleShownFor(response.json<DashboardLotGates>(), ENTREE_DEMO_ID)).toBeNull();
    expect(storedEntryAisleOf(ENTREE_DEMO_ID)).toBeNull();
  });

  it('refuses an aisle on the exit gate with 400 GATE_ENTRY_AISLE_ON_EXIT', async () => {
    const cookies = await sophieOnParkingDemo();

    const refused = await routes.changeEntryAisle(cookies, SORTIE_DEMO_ID, { aisleId: AISLE_A_ID });

    expect(refused.statusCode).toBe(400);
    expect(refused.json()).toMatchObject({ error: 'GATE_ENTRY_AISLE_ON_EXIT', message: 'Only an entry gate opens onto an aisle.' });
    expect(storedEntryAisleOf(SORTIE_DEMO_ID)).toBeNull();
  });

  it('refuses the exit lane with 404 AISLE_NOT_FOUND and keeps aisle A', async () => {
    const cookies = await sophieOnParkingDemo();

    const refused = await routes.changeEntryAisle(cookies, ENTREE_DEMO_ID, { aisleId: EXIT_LANE_ID });

    expect(refused.statusCode).toBe(404);
    expect(refused.json()).toMatchObject({ error: 'AISLE_NOT_FOUND' });
    expect(storedEntryAisleOf(ENTREE_DEMO_ID)).toBe(AISLE_A_ID);
  });

  it('refuses aisle B once it was removed from the plan, with 404 AISLE_NOT_FOUND', async () => {
    const cookies = await sophieOnParkingDemo();
    const removed = await server.inject({ method: 'DELETE', url: `/v1/dashboard/lots/${PARKING_DEMO_ID}/aisles/${AISLE_B_ID}`, cookies, headers: writeHeader });
    expect(removed.statusCode).toBe(200);

    const refused = await routes.changeEntryAisle(cookies, ENTREE_DEMO_ID, { aisleId: AISLE_B_ID });

    expect(refused.statusCode).toBe(404);
    expect(refused.json()).toMatchObject({ error: 'AISLE_NOT_FOUND' });
  });

  it('refuses an aisle of another of Sophie’s lots with 404 AISLE_NOT_FOUND', async () => {
    const cookies = await sophieOnParkingDemo();
    const [demoLevel] = lotMaps.levels;
    const [demoAisle] = demoLevel?.aisles ?? [];
    if (demoLevel === undefined || demoAisle === undefined) {
      throw new Error('Parking Démo has no seeded aisle');
    }
    lotMaps.levels.push({ ...demoLevel, id: 'paliers-p1', lotId: PARKING_TEST_PALIERS_ID, aisles: [{ ...demoAisle, id: PALIERS_AISLE_ID }] });

    const refused = await routes.changeEntryAisle(cookies, ENTREE_DEMO_ID, { aisleId: PALIERS_AISLE_ID });

    expect(refused.statusCode).toBe(404);
    expect(refused.json()).toMatchObject({ error: 'AISLE_NOT_FOUND' });
  });

  it('answers Pierre 404 LOT_NOT_FOUND on Parking Démo, and 404 GATE_NOT_FOUND for his gate under Sophie’s lot', async () => {
    await sophieOnParkingDemo();
    const pierreCookies = await dashboardCookieFor(server, pierre);
    const sophieCookies = await dashboardCookieFor(server, sophie);

    const otherOperator = await routes.changeEntryAisle(pierreCookies, ENTREE_DEMO_ID, { aisleId: AISLE_B_ID });
    const otherLotGate = await routes.changeEntryAisle(sophieCookies, ENTREE_ROY_ID, { aisleId: AISLE_B_ID });

    expect(otherOperator.statusCode).toBe(404);
    expect(otherOperator.json()).toMatchObject({ error: 'LOT_NOT_FOUND' });
    expect(otherLotGate.statusCode).toBe(404);
    expect(otherLotGate.json()).toMatchObject({ error: 'GATE_NOT_FOUND' });
    expect(storedEntryAisleOf(ENTREE_DEMO_ID)).toBe(AISLE_A_ID);
  });

  it.each([
    ['no aisleId', {}],
    ['an aisle id that is no uuid', { aisleId: 'aisle-b' }],
    ['an extra key', { aisleId: AISLE_B_ID, beaconMinor: 2 }],
  ])('refuses a body with %s with 400 and changes nothing', async (_case, payload) => {
    const cookies = await sophieOnParkingDemo();

    const refused = await routes.changeEntryAisle(cookies, ENTREE_DEMO_ID, payload);

    expect(refused.statusCode).toBe(400);
    expect(storedEntryAisleOf(ENTREE_DEMO_ID)).toBe(AISLE_A_ID);
  });

  it('refuses a visitor without a dashboard session with 401', async () => {
    await sophieOnParkingDemo();

    const refused = await routes.changeEntryAisle({}, ENTREE_DEMO_ID, { aisleId: AISLE_B_ID });

    expect(refused.statusCode).toBe(401);
  });
});
