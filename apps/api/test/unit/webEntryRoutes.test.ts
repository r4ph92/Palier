import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { gateQrLink } from '../../src/domain/entries/gateToken.ts';
import { configureServer } from './configureServer.ts';
import { ENTREE_DEMO_SECRET, ENTREE_ROY_SECRET, FakeEntryGateRepository, LAVOIE_ACCOUNT, entreeDemoGate, entreeRoyGate, fakeSessionId } from './fakes/entryFakes.ts';
import { VISITOR_INTENT } from './fakes/webEntryFakes.ts';

const entreeDemoQr = gateQrLink(entreeDemoGate.id, ENTREE_DEMO_SECRET);
const fullParkingDemo = new FakeEntryGateRepository([{ ...entreeDemoGate, lot: { ...entreeDemoGate.lot, vehicleCount: 10 } }]);

// #55: a visitor scans Entrée Démo with the phone's camera and pays on the page, without the app or an account.
describe('web entry routes', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  function start(options: Parameters<typeof configureServer>[0] = {}) {
    const configured = configureServer(options);
    server = configured.server;
    const post = (url: string, payload: object) => server.inject({ method: 'POST', url, payload });
    return {
      ...configured,
      quote: (qrContent: unknown = entreeDemoQr) => post('/v1/web/entries/quote', { qrContent }),
      prepare: (qrContent: unknown = entreeDemoQr) => post('/v1/web/entries/payment', { qrContent }),
      enter: (paymentIntentId = VISITOR_INTENT, qrContent: unknown = entreeDemoQr) => post('/v1/web/entries', { qrContent, paymentIntentId }),
    };
  }

  describe('when the page opens', () => {
    it('answers Parking Démo, its free spots, the 25,00 $ hold at 0,75 $ per 15 min and the Stripe key, without a driver token', async () => {
      const { quote } = start();

      const response = await quote();

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        lotName: 'Parking Démo',
        freeSpotCount: 10,
        tariff: { incrementCents: 75, incrementMinutes: 15, dailyCapCents: 2500 },
        holdCents: 2500,
        checkout: { kind: 'stripe', publishableKey: 'pk_test_palier' },
        openSessionHere: false,
      });
    });

    it('answers a full Parking Démo with no free spot, so the page reads « Complet »', async () => {
      const { quote } = start({ entryGates: fullParkingDemo });

      const response = await quote();

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ lotName: 'Parking Démo', freeSpotCount: 0 });
    });

    it.each([
      ['a token altered by one character', `${entreeDemoQr.slice(0, -1)}${entreeDemoQr.endsWith('A') ? 'B' : 'A'}`, { statusCode: 400, error: 'QR_NOT_RECOGNIZED' }],
      ['a QR content that is not text', 42, { statusCode: 400, error: 'QR_NOT_RECOGNIZED' }],
      ['the QR of Entrée Roy, whose lot is offline', gateQrLink(entreeRoyGate.id, ENTREE_ROY_SECRET), { statusCode: 409, error: 'LOT_NOT_IN_SERVICE' }],
    ])('refuses %s, holding and opening nothing', async (_case, qrContent, refusal) => {
      const { quote, webEntries } = start();

      const response = await quote(qrContent);

      expect(response.statusCode).toBe(refusal.statusCode);
      expect(response.json()).toMatchObject(refusal);
      expect(webEntries.journal).toEqual([]);
    });
  });

  describe('when the visitor pays', () => {
    it('prepares the 25,00 $ hold for Entrée Démo toward Stationnements Lavoie', async () => {
      const { prepare, webEntries } = start();

      const response = await prepare();

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ paymentIntentId: VISITOR_INTENT, clientSecret: `${VISITOR_INTENT}_secret` });
      expect(webEntries.wallet.prepared).toEqual([{ gateId: entreeDemoGate.id, amountCents: 2500, destinationAccountId: LAVOIE_ACCOUNT }]);
    });

    it('refuses LOT_FULL before reaching Stripe when Parking Démo is full', async () => {
      const { prepare, webEntries } = start({ entryGates: fullParkingDemo });

      const response = await prepare();

      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ error: 'LOT_FULL' });
      expect(response.json()).not.toHaveProperty('holdReleased');
      expect(webEntries.wallet.prepared).toEqual([]);
    });

    it('refuses a sixth payment from one address within ten minutes', async () => {
      const { prepare } = start();
      for (let attempt = 0; attempt < 5; attempt += 1) {
        await prepare();
      }

      const sixth = await prepare();

      expect(sixth.statusCode).toBe(429);
      expect(sixth.json()).toMatchObject({ error: 'TOO_MANY_ENTRIES' });
    });
  });

  describe('once the wallet or the card authorized the hold', () => {
    it('answers A-1 with the barrier open, commands the opening and keeps the session token in a 30-day cookie', async () => {
      const { prepare, enter, webEntries } = start();
      await prepare();

      const response = await enter();

      expect(response.statusCode).toBe(201);
      expect(response.json()).toEqual({ spot: { number: 'A-1', levelCode: 'P1', aisleCode: 'A' }, barrierOpened: true });
      expect(webEntries.gateCommander.opened).toEqual([{ gateId: entreeDemoGate.id, lotId: entreeDemoGate.lot.id, sessionId: fakeSessionId(1) }]);
      const cookie = String(response.headers['set-cookie']);
      expect(cookie).toMatch(/^palier_web_session=[A-Za-z0-9_-]{43};/);
      expect(cookie).toContain('Max-Age=2592000');
      expect(cookie).toContain('Path=/v1/web');
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('Secure');
      expect(cookie).toContain('SameSite=Lax');
    });

    it('answers « Complet » with the hold released and opens nothing when the last spot went before the assignment', async () => {
      const { prepare, enter, webEntries } = start();
      await prepare();
      webEntries.sessions.takeEverySpot();

      const response = await enter();

      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ error: 'LOT_FULL', holdReleased: true });
      expect(webEntries.holds.cancelled).toEqual([VISITOR_INTENT]);
      expect(webEntries.gateCommander.opened).toEqual([]);
      expect(response.headers['set-cookie']).toBeUndefined();
    });

    it('refuses an intent Stripe never authorized for this entry', async () => {
      const { prepare, enter, webEntries } = start();
      await prepare();

      const response = await enter('pi_someone_else');

      expect(response.statusCode).toBe(402);
      expect(response.json()).toMatchObject({ error: 'PAYMENT_NOT_AUTHORIZED' });
      expect(webEntries.gateCommander.opened).toEqual([]);
    });

    it('refuses a payment intent id that is not one before reaching Stripe', async () => {
      const { enter, webEntries } = start();

      const response = await enter("pi_1' or '1'='1");

      expect(response.statusCode).toBe(402);
      expect(response.json()).toMatchObject({ error: 'PAYMENT_NOT_AUTHORIZED' });
      expect(webEntries.journal).toEqual([]);
    });

    it('hands the same spot back to a repeated request without a second opening or cookie', async () => {
      const { prepare, enter, webEntries } = start();
      await prepare();
      await enter();

      const repeated = await enter();

      expect(repeated.statusCode).toBe(201);
      expect(repeated.json()).toMatchObject({ spot: { number: 'A-1' } });
      expect(repeated.headers['set-cookie']).toBeUndefined();
      expect(webEntries.gateCommander.opened).toHaveLength(1);
    });
  });

  it.each([
    ['quote', '/v1/web/entries/quote', { qrContent: entreeDemoQr }],
    ['payment', '/v1/web/entries/payment', { qrContent: entreeDemoQr }],
    ['entry', '/v1/web/entries', { qrContent: entreeDemoQr, paymentIntentId: VISITOR_INTENT }],
  ])('answers 503 PAYMENTS_UNAVAILABLE to the %s without Stripe keys or a simulation', async (_step, url, payload) => {
    server = configureServer({ webPayments: false }).server;

    const response = await server.inject({ method: 'POST', url, payload });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ error: 'PAYMENTS_UNAVAILABLE' });
  });
});
