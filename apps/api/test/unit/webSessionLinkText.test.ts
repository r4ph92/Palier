import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { TEST_WEB_ORIGIN } from './configureServer.ts';
import { fakeSessionId } from './fakes/entryFakes.ts';
import { SESSION_NOT_FOUND, tokenOf, webVisitServer } from './fakes/webSessionVisit.ts';

type VisitOptions = Parameters<typeof webVisitServer>[0];

// #59: « Recevoir le lien par texto » on the session page, with MESSAGE_DELIVERY=captured standing in for the provider.
describe('web session link by text', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function confirmedVisitor(options: VisitOptions = {}) {
    const visit = webVisitServer(options);
    server = visit.server;
    const cookie = await visit.enter();
    visit.webEntries.sessions.confirmEntry(fakeSessionId(1));
    const capturedMessages = async () =>
      (await server.inject({ method: 'GET', url: '/demo/messages' })).json<{ messages: { channel: string; to: string; body: string }[] }>().messages.filter(({ channel }) => channel === 'text');
    return { ...visit, cookie, token: tokenOf(cookie), capturedMessages };
  }

  it('texts « Palier : votre place A-1 à Parking Démo » and the link to 514 555-0142', async () => {
    const { textLink, cookie, token, capturedMessages } = await confirmedVisitor();

    const sent = await textLink(cookie, '514 555-0142', 'fr');

    expect(sent.statusCode).toBe(202);
    expect(await capturedMessages()).toEqual([
      expect.objectContaining({ channel: 'text', to: '+15145550142', body: `Palier : votre place A-1 à Parking Démo\n${TEST_WEB_ORIGIN}/session#${token}` }),
    ]);
  });

  it('texts in English when the page is in English', async () => {
    const { textLink, cookie, capturedMessages } = await confirmedVisitor();

    await textLink(cookie, '(514) 555-0142', 'en');

    expect((await capturedMessages())[0]?.body).toMatch(/^Palier: your spot A-1 at Parking Démo\n/);
  });

  it('builds the link from WEB_ORIGIN, never from the Host header', async () => {
    const { cookie, capturedMessages } = await confirmedVisitor();

    await server.inject({ method: 'POST', url: '/v1/web/session/link-text', payload: { phone: '5145550142', language: 'fr' }, headers: { cookie, host: 'evil.example' } });

    expect((await capturedMessages())[0]?.body).toContain(`\n${TEST_WEB_ORIGIN}/session#`);
  });

  it.each(['12345', '+33612345678', '514 555-014', 'cinq un quatre', '1'.repeat(40)])('refuses « %s » as an invalid number, sends nothing and leaves the session as it was', async (phone) => {
    const { textLink, show, cookie, capturedMessages } = await confirmedVisitor();
    const before = (await show(cookie)).json();

    const refused = await textLink(cookie, phone);

    expect(refused.statusCode).toBe(400);
    expect(refused.json()).toMatchObject({ error: 'INVALID_PHONE', message: 'Invalid number. Enter a 10-digit number.' });
    expect(await capturedMessages()).toEqual([]);
    expect((await show(cookie)).json()).toEqual(before);
  });

  it('refuses a 4th text for the session within 24 hours', async () => {
    const { textLink, cookie, capturedMessages } = await confirmedVisitor();
    for (const phone of ['5145550142', '5145550143', '5145550144']) {
      expect((await textLink(cookie, phone)).statusCode).toBe(202);
    }

    const refused = await textLink(cookie, '5145550145');

    expect(refused.statusCode).toBe(429);
    expect(refused.json()).toMatchObject({ error: 'TOO_MANY_TEXTS' });
    expect(await capturedMessages()).toHaveLength(3);
  });

  it('refuses a 6th text from one address within 10 minutes, across sessions', async () => {
    const { textLink, enter, cookie, webEntries } = await confirmedVisitor();
    const secondCookie = await enter();
    webEntries.sessions.confirmEntry(fakeSessionId(2));
    const answers = [];
    for (const sessionCookie of [cookie, cookie, cookie, secondCookie, secondCookie, secondCookie]) {
      answers.push((await textLink(sessionCookie)).statusCode);
    }

    expect(answers).toEqual([202, 202, 202, 202, 202, 429]);
  });

  it('answers « Session introuvable » to a browser without the cookie', async () => {
    const { textLink } = await confirmedVisitor();

    const refused = await textLink(null);

    expect(refused.statusCode).toBe(404);
    expect(refused.json()).toEqual(SESSION_NOT_FOUND);
  });
});

describe('web session text form availability', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function visitor(options: VisitOptions = {}) {
    const visit = webVisitServer(options);
    server = visit.server;
    return { ...visit, cookie: await visit.enter() };
  }

  it('offers the text once the barrier opened and the car went in', async () => {
    const { show, cookie, webEntries } = await visitor();
    webEntries.sessions.confirmEntry(fakeSessionId(1));

    expect((await show(cookie)).json()).toMatchObject({ textLink: true });
  });

  it('offers no text before the entry is confirmed', async () => {
    const { show, textLink, cookie } = await visitor();

    expect((await show(cookie)).json()).toMatchObject({ textLink: false });
    expect((await textLink(cookie)).json()).toMatchObject({ statusCode: 409, error: 'SESSION_NOT_TEXTABLE' });
  });

  it('offers no text once the session is closed', async () => {
    const { show, textLink, cookie, webEntries } = await visitor();
    webEntries.sessions.closePaid(fakeSessionId(1), { exitedAt: new Date(), capturedCents: 75, surplusPaidCents: 0, unpaidCents: 0 });

    expect((await show(cookie)).json()).toMatchObject({ textLink: false });
    expect((await textLink(cookie)).statusCode).toBe(409);
  });

  it('offers no text and serves no /demo/messages with MESSAGE_DELIVERY=none', async () => {
    const { show, textLink, cookie, webEntries } = await visitor({ messageDelivery: 'none' });
    webEntries.sessions.confirmEntry(fakeSessionId(1));

    expect((await show(cookie)).json()).toMatchObject({ textLink: false });
    expect((await textLink(cookie)).json()).toMatchObject({ statusCode: 503, error: 'TEXTS_UNAVAILABLE' });
    expect((await server.inject({ method: 'GET', url: '/demo/messages' })).statusCode).toBe(404);
  });
});
