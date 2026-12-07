import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { fakeSessionId } from './fakes/entryFakes.ts';
import { IPHONE_USER_AGENT, MAC_USER_AGENT } from './fakes/walletPassFakes.ts';
import { visitorWithWalletPasses } from './fakes/walletPassVisit.ts';

const VISITOR_SESSION_ID = fakeSessionId(1);
const ANDROID_USER_AGENT = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const IPAD_USER_AGENT = 'Mozilla/5.0 (iPad; CPU OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';

// #60 (decision 061): the button shows exactly when the route would serve the pass, and the route refuses otherwise.
describe('Wallet pass offer and refusals', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function visitor(options: Parameters<typeof visitorWithWalletPasses>[0] = {}) {
    const visit = await visitorWithWalletPasses(options);
    server = visit.server;
    return visit;
  }

  it('offers the test pass on an iPhone for an entered session still open', async () => {
    const { showOn } = await visitor();

    expect((await showOn(IPHONE_USER_AGENT)).json()).toMatchObject({ walletPass: 'test' });
  });

  it('offers no pass and refuses it without a signer', async () => {
    const { showOn, requestPass } = await visitor({ walletPassSigning: 'none' });

    const response = await requestPass();

    expect((await showOn(IPHONE_USER_AGENT)).json()).toMatchObject({ walletPass: 'none' });
    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ error: 'WALLET_PASSES_UNAVAILABLE' });
  });

  it.each([
    ['a Mac', MAC_USER_AGENT],
    ['an iPad', IPAD_USER_AGENT],
    ['an Android phone', ANDROID_USER_AGENT],
  ])('offers no pass and refuses it on %s', async (_device, userAgent) => {
    const { showOn, requestPass } = await visitor();

    const response = await requestPass(undefined, { userAgent });

    expect((await showOn(userAgent)).json()).toMatchObject({ walletPass: 'none' });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: 'DEVICE_NOT_SUPPORTED' });
  });

  it.each([
    ['not yet entered', 'CREATED'],
    ['closed and paid', 'CLOSED_PAID'],
    ['waiting for its capture after the exit', 'CLOSED_CAPTURE_PENDING'],
    ['cancelled', 'CANCELLED'],
  ] as const)('offers no pass and refuses it for a session %s', async (_case, state) => {
    const { showOn, requestPass, webEntries } = await visitor();
    webEntries.sessions.moveTo(VISITOR_SESSION_ID, state);

    const response = await requestPass();

    expect((await showOn(IPHONE_USER_AGENT)).json()).toMatchObject({ walletPass: 'none' });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: 'SESSION_NOT_PASSABLE' });
  });

  it('serves 10 passes an hour to a session, then refuses with no pass', async () => {
    const { requestPass } = await visitor();

    const answers = await Promise.all(Array.from({ length: 11 }, () => requestPass()));

    expect(answers.filter(({ statusCode }) => statusCode === 200)).toHaveLength(10);
    expect(answers.filter(({ statusCode }) => statusCode === 429).map((answer) => answer.json())).toMatchObject([{ error: 'TOO_MANY_PASSES' }]);
  });

  it('refuses a language the page never sends', async () => {
    const { requestPass } = await visitor();

    expect((await requestPass(undefined, { language: 'de' })).statusCode).toBe(400);
  });
});
