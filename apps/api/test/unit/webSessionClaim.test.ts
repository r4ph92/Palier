import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { fakeSessionId } from './fakes/entryFakes.ts';
import { SESSION_NOT_FOUND, tokenOf, webVisitServer } from './fakes/webSessionVisit.ts';

// #59 (decision 060, 057 addendum): the texted link /session#<token> sets the cookie of the browser that opens it.
describe('web session claim', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function visitorEntered() {
    const visit = webVisitServer();
    server = visit.server;
    const cookie = await visit.enter();
    return { ...visit, cookie, token: tokenOf(cookie) };
  }

  it('sets the cookie in another browser, which then shows the session and finds it again on reload', async () => {
    const { claim, show, token } = await visitorEntered();

    const claimed = await claim(token);
    const newCookie = String(claimed.headers['set-cookie']).split(';')[0] ?? '';

    expect(claimed.statusCode).toBe(204);
    expect(tokenOf(newCookie)).toBe(token);
    expect(String(claimed.headers['set-cookie'])).toMatch(/HttpOnly.*Path=\/v1\/web|Path=\/v1\/web.*HttpOnly/);
    expect((await show(newCookie)).json()).toMatchObject({ session: { kind: 'open', lotName: 'Parking Démo', spot: { number: 'A-1' } } });
    expect((await show(newCookie)).statusCode).toBe(200);
  });

  it.each([
    ['an altered token', (token: string) => `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`],
    ['a spot number', () => 'A-1'],
    ['an empty token', () => ''],
  ])('answers « Session introuvable » and sets no cookie for %s', async (_case, tokenFrom) => {
    const { claim, token } = await visitorEntered();

    const claimed = await claim(tokenFrom(token));

    expect(claimed.statusCode).toBe(404);
    expect(claimed.json()).toEqual(SESSION_NOT_FOUND);
    expect(claimed.headers['set-cookie']).toBeUndefined();
  });

  it('keeps the cookie of a visitor parked in another session, so a hostile link cannot erase their proof', async () => {
    const { claim, enter, show, token } = await visitorEntered();
    const parkedCookie = await enter();

    const claimed = await claim(token, parkedCookie);

    expect(claimed.statusCode).toBe(204);
    expect(claimed.headers['set-cookie']).toBeUndefined();
    expect((await show(parkedCookie)).json()).toMatchObject({ session: { kind: 'open', spot: { number: 'A-2' } } });
  });

  it('replaces a cookie whose session is closed', async () => {
    const { claim, enter, webEntries, token } = await visitorEntered();
    const leftCookie = await enter();
    webEntries.sessions.closePaid(fakeSessionId(2), { exitedAt: new Date(), capturedCents: 75, surplusPaidCents: 0, unpaidCents: 0 });

    const claimed = await claim(token, leftCookie);

    expect(tokenOf(String(claimed.headers['set-cookie']).split(';')[0] ?? '')).toBe(token);
  });

  it('sets the same cookie again when the link is opened in the browser that entered', async () => {
    const { claim, cookie, token } = await visitorEntered();

    const claimed = await claim(token, cookie);

    expect(tokenOf(String(claimed.headers['set-cookie']).split(';')[0] ?? '')).toBe(token);
  });

  it('has no limit by address: the link is opened as often as the visitor wants', async () => {
    const { claim, token } = await visitorEntered();

    const answers = await Promise.all(Array.from({ length: 40 }, () => claim(token)));

    expect(answers.every(({ statusCode }) => statusCode === 204)).toBe(true);
  });
});
