import { gateQrLink } from '../../../src/domain/entries/gateToken.ts';
import { MILLISECONDS_PER_MINUTE } from '../../../src/domain/time/durations.ts';
import { configureServer } from '../configureServer.ts';
import { ENTREE_DEMO_SECRET, entreeDemoGate } from './entryFakes.ts';

type ServerOptions = NonNullable<Parameters<typeof configureServer>[0]>;

const entreeDemoQr = gateQrLink(entreeDemoGate.id, ENTREE_DEMO_SECRET);
const COOKIE_NAME = 'palier_web_session=';

export const SESSION_NOT_FOUND = { statusCode: 404, error: 'SESSION_NOT_FOUND', message: 'No such entry.' };

export function cookieHeader(cookie: string | null): Record<string, string> {
  return cookie === null ? {} : { cookie };
}

export function tokenOf(cookie: string): string {
  return cookie.slice(COOKIE_NAME.length);
}

// A server over fakes whose clock the test moves, and a way to enter Parking Démo through Entrée Démo's QR as a browser.
export function webVisitServer(options: Omit<ServerOptions, 'entryClock'> = {}) {
  let now = new Date();
  const configured = configureServer({ ...options, entryClock: () => now });
  const { server } = configured;
  return {
    ...configured,
    now: () => now,
    advanceMinutes: (minutes: number) => {
      now = new Date(now.getTime() + minutes * MILLISECONDS_PER_MINUTE);
    },
    // Returns the browser's cookie, "palier_web_session=<token>".
    enter: async (): Promise<string> => {
      const prepared = await server.inject({ method: 'POST', url: '/v1/web/entries/payment', payload: { qrContent: entreeDemoQr } });
      const { paymentIntentId } = prepared.json<{ paymentIntentId: string }>();
      const entered = await server.inject({ method: 'POST', url: '/v1/web/entries', payload: { qrContent: entreeDemoQr, paymentIntentId } });
      return String(entered.headers['set-cookie']).split(';')[0] ?? '';
    },
    show: (cookie: string | null, url = '/v1/web/session') => server.inject({ method: 'GET', url, headers: cookieHeader(cookie) }),
    quote: (cookie: string | null) => server.inject({ method: 'POST', url: '/v1/web/entries/quote', payload: { qrContent: entreeDemoQr }, headers: cookieHeader(cookie) }),
    claim: (token: string, cookie: string | null = null) => server.inject({ method: 'POST', url: '/v1/web/session/claim', payload: { token }, headers: cookieHeader(cookie) }),
    textLink: (cookie: string | null, phone = '514 555-0142', language = 'fr') =>
      server.inject({ method: 'POST', url: '/v1/web/session/link-text', payload: { phone, language }, headers: cookieHeader(cookie) }),
  };
}
