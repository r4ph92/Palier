import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { TextMessageSender } from '../../src/domain/messages/TextMessageSender.ts';
import { fakeSessionId } from './fakes/entryFakes.ts';
import { tokenOf, webVisitServer } from './fakes/webSessionVisit.ts';

const PHONE = '514 555-0142';
const PHONE_TRACES = ['5145550142', '555-0142', '555\\u002d0142'];

// A provider that answers with the number in its error, as Twilio does for a refused destination.
const refusingProvider: TextMessageSender = { send: ({ to }) => Promise.reject(new Error(`The 'To' number ${to} is not a valid phone number.`)) };

// #59, decision 060: Palier keeps the number zero days; only the session id and the channel reach the server log.
describe('web session text privacy', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function loggedVisitor(textSender?: TextMessageSender) {
    const lines: string[] = [];
    const visit = webVisitServer({ logStream: { write: (line) => void lines.push(line) }, ...(textSender === undefined ? {} : { textSender }) });
    server = visit.server;
    const cookie = await visit.enter();
    visit.webEntries.sessions.confirmEntry(fakeSessionId(1));
    return { ...visit, cookie, lines };
  }

  const withNumber = (lines: readonly string[]) => lines.filter((line) => PHONE_TRACES.some((trace) => line.includes(trace)));

  it('logs the session id and the channel of a sent link, never the number or the token', async () => {
    const { textLink, cookie, lines } = await loggedVisitor();

    await textLink(cookie, PHONE);

    expect(withNumber(lines)).toEqual([]);
    expect(lines.filter((line) => line.includes(tokenOf(cookie)))).toEqual([]);
    const sent = lines.map((line) => JSON.parse(line) as Record<string, unknown>).find(({ msg }) => msg === 'session link sent');
    expect(sent).toMatchObject({ sessionId: fakeSessionId(1), channel: 'text' });
  });

  it('logs a refused number without it', async () => {
    const { textLink, cookie, lines } = await loggedVisitor();

    await textLink(cookie, '+33 6 12 34 56 78');
    await textLink(cookie, `${PHONE}${'0'.repeat(40)}`);

    expect(withNumber(lines)).toEqual([]);
    expect(lines.join('\n')).not.toContain('+33');
  });

  it('logs a provider failure without its error, which quotes the number', async () => {
    const { textLink, cookie, lines } = await loggedVisitor(refusingProvider);

    const answered = await textLink(cookie, PHONE);

    expect(answered.statusCode).toBe(202);
    expect(withNumber(lines)).toEqual([]);
    expect(lines.some((line) => line.includes('session link not sent'))).toBe(true);
  });

  it('keeps the claimed token out of the request line: it travels in the body', async () => {
    const { claim, cookie, lines } = await loggedVisitor();

    await claim(tokenOf(cookie));

    expect(lines.filter((line) => line.includes(tokenOf(cookie)))).toEqual([]);
  });
});
