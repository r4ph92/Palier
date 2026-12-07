import { gateQrLink } from '../../../src/domain/entries/gateToken.ts';
import { MILLISECONDS_PER_MINUTE } from '../../../src/domain/time/durations.ts';
import { configureServer } from '../configureServer.ts';
import { ENTREE_DEMO_SECRET, entreeDemoGate, fakeSessionId, SORTIE_DEMO_SECRET, sortieDemoGate } from './entryFakes.ts';
import { VISITOR_INTENT } from './webEntryFakes.ts';

export const ENTERED_AT_1802 = new Date(2026, 10, 4, 18, 2);
export const SORTIE_DEMO_QR = gateQrLink(sortieDemoGate.id, SORTIE_DEMO_SECRET);
export const VISITOR_SESSION_ID = fakeSessionId(1);
const ENTREE_DEMO_QR = gateQrLink(entreeDemoGate.id, ENTREE_DEMO_SECRET);

// #57: a visitor who entered Parking Démo by the web page at 18 h 02, with the entry loop seen, and the cookie the entry set.
export async function visitorInParkingDemo() {
  let now = ENTERED_AT_1802;
  const configured = configureServer({ entryClock: () => now });
  const { server, webEntries } = configured;
  await server.inject({ method: 'POST', url: '/v1/web/entries/payment', payload: { qrContent: ENTREE_DEMO_QR } });
  const entered = await server.inject({ method: 'POST', url: '/v1/web/entries', payload: { qrContent: ENTREE_DEMO_QR, paymentIntentId: VISITOR_INTENT } });
  const cookie = String(entered.headers['set-cookie']).split(';')[0] ?? '';
  webEntries.sessions.moveTo(VISITOR_SESSION_ID, 'ENTRY_CONFIRMED');
  return {
    ...configured,
    cookie,
    advanceMinutes: (minutes: number) => {
      now = new Date(now.getTime() + minutes * MILLISECONDS_PER_MINUTE);
    },
    scanExit: (qrContent = SORTIE_DEMO_QR, headerCookie: string | null = cookie) =>
      server.inject({ method: 'POST', url: '/v1/web/exits', payload: { qrContent }, headers: headerCookie === null ? {} : { cookie: headerCookie } }),
  };
}
