import { fakeSessionId } from './entryFakes.ts';
import { IPHONE_USER_AGENT } from './walletPassFakes.ts';
import { cookieHeader, tokenOf, webVisitServer } from './webSessionVisit.ts';
import { SORTIE_DEMO_QR } from './webExitScenario.ts';

interface PassRequest {
  readonly userAgent?: string;
  readonly language?: string;
}

// #60: a visitor on an iPhone, entered in Parking Démo with the entry loop seen, on a server with the development signer.
export async function visitorWithWalletPasses(options: NonNullable<Parameters<typeof webVisitServer>[0]> = {}) {
  const visit = webVisitServer({ walletPassSigning: 'development', ...options });
  const cookie = await visit.enter();
  visit.webEntries.sessions.moveTo(fakeSessionId(1), 'ENTRY_CONFIRMED');
  const { server } = visit;
  return {
    ...visit,
    cookie,
    token: tokenOf(cookie),
    requestPass: (headerCookie: string | null = cookie, { userAgent = IPHONE_USER_AGENT, language = 'fr' }: PassRequest = {}) =>
      server.inject({ method: 'GET', url: `/v1/web/session/pass?language=${language}`, headers: { ...cookieHeader(headerCookie), 'user-agent': userAgent } }),
    showOn: (userAgent: string, headerCookie: string | null = cookie) =>
      server.inject({ method: 'GET', url: '/v1/web/session', headers: { ...cookieHeader(headerCookie), 'user-agent': userAgent } }),
    scanExit: (headerCookie: string) => server.inject({ method: 'POST', url: '/v1/web/exits', payload: { qrContent: SORTIE_DEMO_QR }, headers: cookieHeader(headerCookie) }),
  };
}

// The browser's cookie after the claim of a link; empty when the claim set none.
export function claimedCookieOf(setCookie: string | string[] | undefined): string {
  return String(setCookie).split(';')[0] ?? '';
}
