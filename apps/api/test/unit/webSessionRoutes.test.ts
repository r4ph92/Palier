import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { MILLISECONDS_PER_DAY, MILLISECONDS_PER_MINUTE } from '../../src/domain/time/durations.ts';
import { fakeSessionId } from './fakes/entryFakes.ts';
import { SESSION_NOT_FOUND as NOT_FOUND_BODY, webVisitServer } from './fakes/webSessionVisit.ts';

const SPOT_A1 = { number: 'A-1', levelCode: 'P1', aisleCode: 'A' };

// #56: the visitor's browser finds its session again through the cookie set at entry, and only through it.
describe('web session route', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function enterParkingDemo() {
    const visit = webVisitServer();
    server = visit.server;
    const enteredAt = visit.now();
    const cookie = await visit.enter();
    return {
      ...visit,
      cookie,
      enteredAt,
      show: (headerCookie: string | null = cookie, url?: string) => visit.show(headerCookie, url),
      quote: (headerCookie: string | null = cookie) => visit.quote(headerCookie),
    };
  }

  it('shows the spot, entry time, elapsed time and amount so far 50 minutes after entering Parking Démo', async () => {
    const { show, advanceMinutes, enteredAt } = await enterParkingDemo();
    advanceMinutes(50);

    const response = await show();

    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.json()).toEqual({
      session: { kind: 'open', lotName: 'Parking Démo', spot: SPOT_A1, enteredAt: enteredAt.toISOString(), elapsedMinutes: 50, amountCents: 300, dailyCapCents: 2500 },
      textLink: false,
      walletPass: 'none',
    });
  });

  it('still shows the session 29 days after the entry', async () => {
    const { show, advanceMinutes } = await enterParkingDemo();
    advanceMinutes(29 * (MILLISECONDS_PER_DAY / MILLISECONDS_PER_MINUTE));

    const response = await show();

    expect(response.statusCode).toBe(200);
  });

  it('finds nothing once 30 days passed since the entry, even with the cookie replayed', async () => {
    const { show, advanceMinutes } = await enterParkingDemo();
    advanceMinutes(30 * (MILLISECONDS_PER_DAY / MILLISECONDS_PER_MINUTE) + 1);

    const response = await show();

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual(NOT_FOUND_BODY);
  });

  it.each([
    ['another browser with no cookie', null, '/v1/web/session'],
    ['an altered token', 'alter', '/v1/web/session'],
    ['a token that is not one', 'palier_web_session=A-1', '/v1/web/session'],
    ['a spot number in the query', null, '/v1/web/session?spot=A-1'],
    ['a session id in the query', null, `/v1/web/session?sessionId=${fakeSessionId(1)}`],
  ])('answers « Session introuvable » and nothing about any session to %s', async (_case, cookieCase, url) => {
    const { show, cookie } = await enterParkingDemo();
    const sentCookie = cookieCase === 'alter' ? `${cookie.slice(0, -1)}${cookie.endsWith('A') ? 'B' : 'A'}` : cookieCase;

    const response = await show(sentCookie, url);

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual(NOT_FOUND_BODY);
  });

  it('has no route that takes a spot number in its path', async () => {
    const { show, cookie } = await enterParkingDemo();

    const response = await show(cookie, '/v1/web/session/A-1');

    expect(response.statusCode).toBe(404);
    expect(response.body).not.toContain('A-1');
  });

  it('shows the receipt once the visitor left and paid 2 h 10 min', async () => {
    const { show, webEntries, enteredAt } = await enterParkingDemo();
    const exitedAt = new Date(enteredAt.getTime() + 130 * MILLISECONDS_PER_MINUTE);
    webEntries.sessions.closePaid(fakeSessionId(1), { exitedAt, capturedCents: 675, surplusPaidCents: 0, unpaidCents: 0 });

    const response = await show();

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      session: {
        kind: 'receipt',
        lotName: 'Parking Démo',
        enteredAt: enteredAt.toISOString(),
        cardLast4: '4242',
        exitedAt: exitedAt.toISOString(),
        durationMinutes: 130,
        increments: 9,
        incrementCents: 75,
        totalCents: 675,
        capped: false,
        lines: [],
        unpaidCents: 0,
      },
      textLink: false,
      walletPass: 'none',
    });
  });

  it('says the session ended, without a receipt, when the entry was cancelled', async () => {
    const { show, webEntries } = await enterParkingDemo();
    await webEntries.sessions.cancel(fakeSessionId(1));

    const response = await show();

    expect(response.json()).toEqual({ session: { kind: 'ended', lotName: 'Parking Démo' }, textLink: false, walletPass: 'none' });
  });

  it('says the receipt follows while the exit capture waits for Stripe', async () => {
    const { show, webEntries } = await enterParkingDemo();
    webEntries.sessions.moveTo(fakeSessionId(1), 'CLOSED_CAPTURE_PENDING');

    const response = await show();

    expect(response.json()).toEqual({ session: { kind: 'receipt-pending', lotName: 'Parking Démo' }, textLink: false, walletPass: 'none' });
  });

  describe('when the visitor scans Entrée Démo again', () => {
    it('tells the page this browser has a session open in Parking Démo', async () => {
      const { quote } = await enterParkingDemo();

      const response = await quote();

      expect(response.json()).toMatchObject({ lotName: 'Parking Démo', openSessionHere: true });
    });

    it('offers a new entry to a browser without the cookie', async () => {
      const { quote } = await enterParkingDemo();

      const response = await quote(null);

      expect(response.json()).toMatchObject({ openSessionHere: false });
    });

    it('offers a new entry once the session is closed', async () => {
      const { quote, webEntries } = await enterParkingDemo();
      webEntries.sessions.closePaid(fakeSessionId(1), { exitedAt: new Date(), capturedCents: 75, surplusPaidCents: 0, unpaidCents: 0 });

      const response = await quote();

      expect(response.json()).toMatchObject({ openSessionHere: false });
    });
  });
});
