import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { TEST_WEB_ORIGIN } from './configureServer.ts';
import { capturedEmails, enterFromPageIn, replayEntry } from './fakes/webEmails.ts';
import { VISITOR_EMAIL, VISITOR_INTENT } from './fakes/webEntryFakes.ts';
import { cookieHeader, SESSION_NOT_FOUND, tokenOf, webVisitServer } from './fakes/webSessionVisit.ts';
import { SORTIE_DEMO_QR } from './fakes/webExitScenario.ts';
import { fakeSessionId } from './fakes/entryFakes.ts';

type VisitOptions = Parameters<typeof webVisitServer>[0];

// #58 (decision 062): the session link by email at entry, to the address the wallet or the card form gave Stripe.
describe('web session link by email', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  function visit(options: VisitOptions = {}) {
    const visitServer = webVisitServer(options);
    server = visitServer.server;
    return visitServer;
  }

  async function linkOfFirstEmail(): Promise<string> {
    const [email] = await capturedEmails(server);
    return /https:\/\/\S+/.exec(email?.body ?? '')?.[0] ?? '';
  }

  it('emails « Votre place A-1 à Parking Démo » with the fragment link to the session', async () => {
    visit();

    const cookie = await enterFromPageIn(server, 'fr');

    expect(await capturedEmails(server)).toEqual([expect.objectContaining({ channel: 'email', to: VISITOR_EMAIL, subject: 'Votre place A-1 à Parking Démo' })]);
    expect(await linkOfFirstEmail()).toBe(`${TEST_WEB_ORIGIN}/session#${tokenOf(cookie)}`);
  });

  it('writes the email in English when the page was in English at entry', async () => {
    visit();

    await enterFromPageIn(server, 'en');

    const [email] = await capturedEmails(server);
    expect(email?.subject).toBe('Your spot A-1 at Parking Démo');
    expect(email?.body).toContain('Open this link to find your session');
  });

  it('opens the session in another browser, whose exit QR scan then works', async () => {
    const { claim, show, webEntries } = visit();
    await enterFromPageIn(server, 'fr');
    webEntries.sessions.confirmEntry(fakeSessionId(1));
    const token = (await linkOfFirstEmail()).split('#')[1] ?? '';

    const claimed = await claim(token);
    const otherBrowser = String(claimed.headers['set-cookie']).split(';')[0] ?? '';
    const left = await server.inject({ method: 'POST', url: '/v1/web/exits', payload: { qrContent: SORTIE_DEMO_QR }, headers: cookieHeader(otherBrowser) });

    expect((await show(otherBrowser)).json()).toMatchObject({ session: { kind: 'receipt', lotName: 'Parking Démo' } });
    expect(left.statusCode).toBe(200);
    expect(left.json()).toMatchObject({ session: { kind: 'receipt' } });
  });

  it('answers « Session introuvable » for a link whose token was altered', async () => {
    const { claim } = visit();
    await enterFromPageIn(server, 'fr');
    const token = (await linkOfFirstEmail()).split('#')[1] ?? '';

    const claimed = await claim(`${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`);

    expect(claimed.statusCode).toBe(404);
    expect(claimed.json()).toEqual(SESSION_NOT_FOUND);
  });

  it('sends nothing when the visitor shared no address', async () => {
    const { webEntries } = visit();
    webEntries.wallet.sharedEmail = null;

    const cookie = await enterFromPageIn(server, 'fr');

    expect(cookie).not.toBe('');
    expect(await capturedEmails(server)).toEqual([]);
  });

  it('sends the link once, not again when the page replays the same payment', async () => {
    visit();
    await enterFromPageIn(server, 'fr');

    const replayed = await replayEntry(server, VISITOR_INTENT);

    expect(replayed.statusCode).toBe(201);
    expect(await capturedEmails(server)).toHaveLength(1);
  });

  it('sends nothing with MESSAGE_DELIVERY=none', async () => {
    const { webEntries } = visit({ messageDelivery: 'none' });

    await enterFromPageIn(server, 'fr');

    expect(webEntries.dependencies.visitorEmails).toBeNull();
  });

  it('still admits the visitor when Stripe cannot say the address, and logs neither the address nor the link', async () => {
    const lines: string[] = [];
    const { webEntries } = visit({ logStream: { write: (line) => void lines.push(line) } });
    webEntries.wallet.contactFailure = new Error(`Stripe unreachable for ${VISITOR_EMAIL}`);

    const cookie = await enterFromPageIn(server, 'fr');
    await capturedEmails(server);

    expect(cookie).not.toBe('');
    expect(lines.some((line) => line.includes('session link email not sent') && line.includes('"channel":"email"'))).toBe(true);
    expect(lines.join('\n')).not.toContain(VISITOR_EMAIL);
    expect(lines.join('\n')).not.toContain(tokenOf(cookie));
  });

  it('logs the session id and the channel only once the link is emailed', async () => {
    const lines: string[] = [];
    visit({ logStream: { write: (line) => void lines.push(line) } });

    const cookie = await enterFromPageIn(server, 'fr');
    await capturedEmails(server);

    const sent = lines.find((line) => line.includes('session link email sent')) ?? '';
    expect(JSON.parse(sent)).toMatchObject({ sessionId: fakeSessionId(1), channel: 'email' });
    expect(lines.join('\n')).not.toContain(VISITOR_EMAIL);
    expect(lines.join('\n')).not.toContain(tokenOf(cookie));
  });
});
