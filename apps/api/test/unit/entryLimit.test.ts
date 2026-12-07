import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { ENTRY_LIMIT, ENTRY_WINDOW_MILLISECONDS } from '../../src/domain/entries/entryLimit.ts';
import { gateQrLink } from '../../src/domain/entries/gateToken.ts';
import { configureServer } from './configureServer.ts';
import { ENTREE_DEMO_SECRET, entreeDemoGate, fakeSessionId, ACCEPTED_DEMO_TARIFF } from './fakes/entryFakes.ts';
import { readyDriver } from './fakes/readyDriver.ts';

const entreeDemoQr = gateQrLink(entreeDemoGate.id, ENTREE_DEMO_SECRET);
const START = new Date('2026-01-01T12:00:00Z');
const CARD_SETUP_LIMIT = 5;

describe('the entry limit of POST /v1/entries', () => {
  let server: FastifyInstance;

  afterEach(async () => {
    vi.useRealTimers();
    await server.close();
  });

  async function startWithJulieReady() {
    const configured = configureServer();
    server = configured.server;
    const headers = await readyDriver(configured.driverRepository, configured.vehicleRepository);
    const enter = (qrContent: unknown) => server.inject({ method: 'POST', url: '/v1/entries', headers, payload: { qrContent, tariff: ACCEPTED_DEMO_TARIFF } });
    const startCardSetup = () => server.inject({ method: 'POST', url: '/v1/me/setup-intent', headers });
    return { ...configured, enter, startCardSetup };
  }

  async function enterUpToTheLimit({ enter, entries }: Awaited<ReturnType<typeof startWithJulieReady>>) {
    for (let attempt = 1; attempt <= ENTRY_LIMIT; attempt += 1) {
      await enter(entreeDemoQr);
      entries.sessions.cancelIfCreated(fakeSessionId(attempt));
    }
  }

  it('refuses a sixth entry that would reach Stripe within ten minutes', async () => {
    const { enter, entries } = await startWithJulieReady();
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await enter(entreeDemoQr);
      entries.sessions.cancelIfCreated(fakeSessionId(attempt));
    }

    const sixth = await enter(entreeDemoQr);

    expect(sixth.statusCode).toBe(429);
    expect(sixth.json()).toEqual({ statusCode: 429, error: 'TOO_MANY_ENTRIES', message: 'Too many entry attempts. Try again in a few minutes.' });
  });

  it('does not count replayed scans of the same entry against the limit', async () => {
    const { enter, entries } = await startWithJulieReady();
    await enter(entreeDemoQr);
    for (let replay = 0; replay < 5; replay += 1) {
      await enter(entreeDemoQr);
    }

    const sixthReplay = await enter(entreeDemoQr);

    expect(sixthReplay.statusCode).toBe(201);
    expect(entries.payments.authorized).toHaveLength(1);
  });

  it('does not count refused QRs against the limit', async () => {
    const { enter } = await startWithJulieReady();
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await enter('not a QR');
    }

    expect((await enter(entreeDemoQr)).statusCode).toBe(201);
  });

  it('does not refuse an entry after five card setups: each limit counts on its own (#99)', async () => {
    const { enter, startCardSetup } = await startWithJulieReady();
    const setups = [];
    for (let attempt = 0; attempt < CARD_SETUP_LIMIT; attempt += 1) {
      setups.push(await startCardSetup());
    }

    const entry = await enter(entreeDemoQr);

    expect(setups.map((setup) => setup.statusCode)).toEqual([200, 200, 200, 200, 200]);
    expect(entry.statusCode).toBe(201);
  });

  it('accepts an entry again once ten minutes have passed since the fifth (#99)', async () => {
    vi.useFakeTimers({ now: START, toFake: ['Date'] });
    const rigged = await startWithJulieReady();
    await enterUpToTheLimit(rigged);
    expect((await rigged.enter(entreeDemoQr)).statusCode).toBe(429);
    vi.setSystemTime(START.getTime() + ENTRY_WINDOW_MILLISECONDS);

    const later = await rigged.enter(entreeDemoQr);

    expect(later.statusCode).toBe(201);
  });
});
