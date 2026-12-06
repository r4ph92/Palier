import { afterEach, describe, expect, it } from 'vitest';
import type { DashboardLotMap } from '@palier/shared-types';
import type { FastifyInstance } from 'fastify';
import { GARAGE_ROY_ID } from '../../src/seed/fixtures/garageRoy.ts';
import { PARKING_DEMO_ID } from '../../src/seed/fixtures/parkingDemo.ts';
import { pierre, sophie } from './fakes/dashboardFixtures.ts';
import { dashboardCookieFor, startDashboardServer, writeHeader } from './fakes/dashboardServer.ts';
import type { FakeLotSpotRepository, FakeSpot } from './fakes/fakeLotSpotRepository.ts';
import { levelIdOf, lotMapRoutesOf, type Cookies } from './fakes/lotMapRoutes.ts';
import { aisleIdOf, lotSpotRoutesOf, spotsOf, type LotSpotRoutes } from './fakes/lotSpotRoutes.ts';

const CHANGES_PER_WINDOW = 30;
const TEN_MINUTES_IN_SECONDS = 600;

describe('limiting the service changes of one member', () => {
  let server: FastifyInstance;
  let spots: FakeLotSpotRepository;
  let routes: LotSpotRoutes;

  afterEach(() => server.close());

  async function sophieOnSpotA3() {
    ({ server, lotSpots: spots } = startDashboardServer());
    routes = lotSpotRoutesOf(server, PARKING_DEMO_ID);
    const spot = spots.spots.find(({ lotId, number }) => lotId === PARKING_DEMO_ID && number === 'A-3') as FakeSpot;
    return { spot, cookies: await dashboardCookieFor(server, sophie) };
  }

  async function garageRoySpotA1() {
    const royRoutes = lotSpotRoutesOf(server);
    const mapRoutes = lotMapRoutesOf(server);
    const pierresCookies = await dashboardCookieFor(server, pierre);
    const levelId = levelIdOf((await mapRoutes.addLevel(pierresCookies, 'P1')).json<DashboardLotMap>(), 'P1');
    const aisleId = aisleIdOf((await mapRoutes.addAisle(pierresCookies, levelId)).json<DashboardLotMap>(), 'A');
    await royRoutes.addSpots(pierresCookies, aisleId, spotsOf('A-', '1', '1'));
    const royFirstSpot = spots.spots.find(({ lotId }) => lotId === GARAGE_ROY_ID) as FakeSpot;
    return { royRoutes, pierresCookies, royFirstSpot };
  }

  async function toggleTimes(count: number, spot: FakeSpot, cookies: Cookies): Promise<void> {
    for (let change = 0; change < count; change += 1) {
      await routes.setService(cookies, spot.id, change % 2 === 0);
    }
  }

  it('refuses the 31st change in 10 minutes with 429 and Retry-After, and the spot stays as it was', async () => {
    const { spot, cookies } = await sophieOnSpotA3();
    await toggleTimes(CHANGES_PER_WINDOW, spot, cookies);
    const stateBefore = spot.state;
    const tracesBefore = spots.serviceChanges.length;

    const refused = await routes.setService(cookies, spot.id, spot.state !== 'OUT_OF_SERVICE');

    expect(refused.statusCode).toBe(429);
    expect(refused.headers['retry-after']).toBe(String(TEN_MINUTES_IN_SECONDS));
    expect(refused.json()).toMatchObject({ error: 'TOO_MANY_SPOT_SERVICE_CHANGES' });
    expect(spot.state).toBe(stateBefore);
    expect(spots.serviceChanges).toHaveLength(tracesBefore);
  });

  it('counts each member separately: Pierre still changes a spot of Garage Roy after Sophie was refused', async () => {
    const { spot, cookies } = await sophieOnSpotA3();
    await toggleTimes(CHANGES_PER_WINDOW + 1, spot, cookies);
    const { royRoutes, pierresCookies, royFirstSpot } = await garageRoySpotA1();

    const changed = await royRoutes.setService(pierresCookies, royFirstSpot.id, true);

    expect(changed.statusCode).toBe(200);
    expect(royFirstSpot.state).toBe('OUT_OF_SERVICE');
  });

  it('does not count a request the schema rejects', async () => {
    const { spot, cookies } = await sophieOnSpotA3();
    for (let attempt = 0; attempt < CHANGES_PER_WINDOW + 1; attempt += 1) {
      await server.inject({ method: 'PUT', url: `/v1/dashboard/lots/${PARKING_DEMO_ID}/spots/${spot.id}/service`, cookies, headers: writeHeader, payload: { outOfService: 'yes' } });
    }

    expect((await routes.setService(cookies, spot.id, true)).statusCode).toBe(200);
  });
});
