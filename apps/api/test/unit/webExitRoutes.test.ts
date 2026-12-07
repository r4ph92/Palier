import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { gateQrLink } from '../../src/domain/entries/gateToken.ts';
import { ENTREE_DEMO_SECRET, entreeDemoGate, SORTIE_ROY_SECRET, sortieDemoGate, sortieRoyGate } from './fakes/entryFakes.ts';
import { ENTERED_AT_1802, visitorInParkingDemo, VISITOR_SESSION_ID } from './fakes/webExitScenario.ts';
import { VISITOR_INTENT } from './fakes/webEntryFakes.ts';

const AT_2117 = new Date(2026, 10, 4, 21, 17);
const MINUTES_1802_TO_2117 = 195;
const RECEIPT_975 = {
  kind: 'receipt',
  lotName: 'Parking Démo',
  enteredAt: ENTERED_AT_1802.toISOString(),
  cardLast4: '4242',
  exitedAt: AT_2117.toISOString(),
  durationMinutes: 195,
  increments: 13,
  incrementCents: 75,
  totalCents: 975,
  capped: false,
  lines: [],
  unpaidCents: 0,
};

// #57: the visitor without the app leaves by scanning Sortie Démo's QR in the browser that entered.
describe('POST /v1/web/exits', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function atTheExitAt2117() {
    const visitor = await visitorInParkingDemo();
    server = visitor.server;
    visitor.advanceMinutes(MINUTES_1802_TO_2117);
    return visitor;
  }

  it('captures 9,75 $ at 21 h 17, opens Sortie Démo and answers the receipt', async () => {
    const { scanExit, webEntries } = await atTheExitAt2117();

    const response = await scanExit();

    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.json()).toEqual({ session: RECEIPT_975, textLink: false, walletPass: 'none' });
    expect(webEntries.holds.captured).toEqual([{ sessionId: VISITOR_SESSION_ID, paymentIntentId: VISITOR_INTENT, amountCents: 975 }]);
    expect(webEntries.exitClosings.closings).toMatchObject([{ sessionId: VISITOR_SESSION_ID, exitGateId: sortieDemoGate.id, identification: 'APP' }]);
  });

  it('shows the same receipt on a second scan, without a second capture or opening', async () => {
    const { scanExit, webEntries, advanceMinutes } = await atTheExitAt2117();
    await scanExit();
    advanceMinutes(10);

    const response = await scanExit();

    expect(response.json()).toEqual({ session: RECEIPT_975, textLink: false, walletPass: 'none' });
    expect(webEntries.holds.captured).toHaveLength(1);
    expect(webEntries.exitClosings.openedGateIds).toEqual([sortieDemoGate.id]);
  });

  it('opens the barrier and says the receipt follows when Stripe cannot be reached', async () => {
    const { scanExit, webEntries } = await atTheExitAt2117();
    webEntries.holds.captureOutcome = 'failed';

    const response = await scanExit();

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ session: { kind: 'receipt-pending', lotName: 'Parking Démo' }, textLink: false, walletPass: 'none' });
    expect(webEntries.exitClosings.pendingClosings).toMatchObject([{ sessionId: VISITOR_SESSION_ID, exitGateId: sortieDemoGate.id, pendingCaptureCents: 975 }]);
  });

  it('says the receipt follows again, without capturing, when the pending exit is scanned again', async () => {
    const { scanExit, webEntries } = await atTheExitAt2117();
    webEntries.holds.captureOutcome = 'failed';
    await scanExit();
    webEntries.holds.captureOutcome = 'captured';

    const response = await scanExit();

    expect(response.json()).toEqual({ session: { kind: 'receipt-pending', lotName: 'Parking Démo' }, textLink: false, walletPass: 'none' });
    expect(webEntries.holds.captured).toEqual([]);
    expect(webEntries.exitClosings.openedGateIds).toHaveLength(1);
  });

  describe('captures and opens nothing', () => {
    it.each([
      ['for a browser with no cookie', null],
      ['for a cookie that names no session', 'palier_web_session=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'],
    ])('answers SESSION_NOT_FOUND %s', async (_case, cookie) => {
      const { scanExit, webEntries } = await atTheExitAt2117();

      const response = await scanExit(undefined, cookie);

      expect(response.statusCode).toBe(404);
      expect(response.json()).toMatchObject({ error: 'SESSION_NOT_FOUND' });
      expect(webEntries.holds.captured).toEqual([]);
      expect(webEntries.exitClosings.openedGateIds).toEqual([]);
    });

    it("answers QR_NOT_THIS_LOT for Garage Roy's exit QR", async () => {
      const { scanExit, webEntries } = await atTheExitAt2117();

      const response = await scanExit(gateQrLink(sortieRoyGate.id, SORTIE_ROY_SECRET));

      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ error: 'QR_NOT_THIS_LOT' });
      expect(webEntries.holds.captured).toEqual([]);
      expect(webEntries.exitClosings.openedGateIds).toEqual([]);
    });

    it.each([
      ['NOT_AN_EXIT_GATE', 409, gateQrLink(entreeDemoGate.id, ENTREE_DEMO_SECRET)],
      ['QR_NOT_RECOGNIZED', 400, gateQrLink(sortieDemoGate.id, ENTREE_DEMO_SECRET)],
      ['QR_NOT_RECOGNIZED', 400, 'x'.repeat(5000)],
    ])('answers %s for a QR that is not an exit of Palier', async (error, statusCode, qrContent) => {
      const { scanExit, webEntries } = await atTheExitAt2117();

      const response = await scanExit(qrContent);

      expect(response.statusCode).toBe(statusCode);
      expect(response.json()).toMatchObject({ error });
      expect(webEntries.exitClosings.openedGateIds).toEqual([]);
    });

    it.each([
      ['ENTRY_NOT_CONFIRMED', 'CREATED'],
      ['SESSION_CLOSED', 'CANCELLED'],
      ['SESSION_CLOSED', 'CLOSED_BY_STAFF'],
    ] as const)('answers %s for a session %s', async (error, state) => {
      const { scanExit, webEntries } = await atTheExitAt2117();
      webEntries.sessions.moveTo(VISITOR_SESSION_ID, state);

      const response = await scanExit();

      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ error });
      expect(webEntries.holds.captured).toEqual([]);
    });
  });

  it('refuses the 31st scan in 10 minutes from one address', async () => {
    const { scanExit } = await atTheExitAt2117();
    for (let scan = 0; scan < 30; scan += 1) {
      await scanExit();
    }

    const response = await scanExit();

    expect(response.statusCode).toBe(429);
    expect(response.json()).toMatchObject({ error: 'TOO_MANY_EXITS' });
  });
});
