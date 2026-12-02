import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { LotPricingChange } from '@palier/shared-types/lotPricing';
import { pierre, sophie } from './fakes/dashboardFixtures.ts';
import { dashboardCookieFor, startDashboardServer, writeHeader } from './fakes/dashboardServer.ts';
import { garageRoyDetails, seededPricing } from './fakes/fakeLotSetupRepository.ts';

const royPricing = { incrementCents: 100, incrementMinutes: 20, dailyCapCents: 1800, holdQuota: 4 };
const garageRoyNord = { name: 'Garage Roy Nord', address: '8000, boulevard Saint-Laurent, Montréal', latitude: 45.54, longitude: -73.62, capacity: 40 };
const LOT_NOT_FOUND = { statusCode: 404, error: 'LOT_NOT_FOUND', message: 'No such lot.' };

describe('the pricing history of a lot', () => {
  let server: FastifyInstance;
  let cookies: Record<string, string>;

  afterEach(() => server.close());

  async function signIn(user: typeof pierre) {
    ({ server } = startDashboardServer());
    cookies = await dashboardCookieFor(server, user);
  }

  function putPricing(lotId: string, payload: object) {
    return server.inject({ method: 'PUT', url: `/v1/dashboard/lots/${lotId}/pricing`, cookies, headers: writeHeader, payload });
  }

  async function historyOf(lotId: string, asCookies = cookies) {
    return server.inject({ method: 'GET', url: `/v1/dashboard/lots/${lotId}/pricing-history`, cookies: asCookies });
  }

  async function changesOf(lotId: string): Promise<LotPricingChange[]> {
    return (await historyOf(lotId)).json<LotPricingChange[]>();
  }

  it('records Pierre, the time, the previous values and the new ones when he changes Garage Roy', async () => {
    await signIn(pierre);

    await putPricing(garageRoyDetails.id, royPricing);

    expect(await changesOf(garageRoyDetails.id)).toEqual([{ changedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/), changedBy: 'Pierre Roy', previous: seededPricing, next: royPricing }]);
  });

  it('records no previous values for the first pricing of Garage Roy Nord', async () => {
    await signIn(pierre);
    const created = await server.inject({ method: 'POST', url: '/v1/dashboard/lots', cookies, headers: writeHeader, payload: garageRoyNord });
    const lotId = created.json<{ id: string }>().id;

    await putPricing(lotId, royPricing);

    expect(await changesOf(lotId)).toEqual([expect.objectContaining({ previous: null, next: royPricing })]);
  });

  it('lists three saved changes newest first', async () => {
    await signIn(pierre);
    const caps = [1800, 1900, 2000];
    for (const dailyCapCents of caps) {
      await putPricing(garageRoyDetails.id, { ...royPricing, dailyCapCents });
    }

    const changes = await changesOf(garageRoyDetails.id);

    expect(changes.map(({ next }) => next.dailyCapCents)).toEqual([2000, 1900, 1800]);
    expect(changes.map(({ previous }) => previous?.dailyCapCents)).toEqual([1900, 1800, 2500]);
    expect(Date.parse(changes[0]?.changedAt ?? '')).toBeGreaterThan(Date.parse(changes[2]?.changedAt ?? ''));
  });

  it('adds no line when the tariff is refused for an empty daily cap', async () => {
    await signIn(pierre);

    const refused = await putPricing(garageRoyDetails.id, { ...royPricing, dailyCapCents: null });

    expect(refused.json()).toMatchObject({ error: 'PRICING_DAILY_CAP_REQUIRED' });
    expect(await changesOf(garageRoyDetails.id)).toEqual([]);
  });

  it('adds no line when Pierre saves the values already in place', async () => {
    await signIn(pierre);

    const saved = await putPricing(garageRoyDetails.id, seededPricing);

    expect(saved.statusCode).toBe(200);
    expect(await changesOf(garageRoyDetails.id)).toEqual([]);
  });

  it('answers Sophie not found on Garage Roy, the same as a lot that does not exist, and returns none of Pierre’s lines', async () => {
    await signIn(pierre);
    await putPricing(garageRoyDetails.id, royPricing);
    const sophieCookies = await dashboardCookieFor(server, sophie);

    const foreign = await historyOf(garageRoyDetails.id, sophieCookies);
    const unknown = await historyOf('00000000-0000-4000-8000-000000000999', sophieCookies);
    const malformed = await historyOf('not-a-lot', sophieCookies);

    expect(foreign.statusCode).toBe(404);
    expect(foreign.json()).toEqual(LOT_NOT_FOUND);
    expect(unknown.json()).toEqual(LOT_NOT_FOUND);
    expect(malformed.json()).toEqual(LOT_NOT_FOUND);
    expect(foreign.body).not.toContain('Pierre');
  });

  it('refuses a visitor without a dashboard session', async () => {
    await signIn(pierre);

    const anonymous = await historyOf(garageRoyDetails.id, {});

    expect(anonymous.statusCode).toBe(401);
  });
});
