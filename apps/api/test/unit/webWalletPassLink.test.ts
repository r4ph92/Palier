import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { fakeSessionId } from './fakes/entryFakes.ts';
import { passJsonOf, readPkpass } from './fakes/pkpassReader.ts';
import { claimedCookieOf, visitorWithWalletPasses } from './fakes/walletPassVisit.ts';

// #60: the pass's QR and back link are the #59 link, which a browser without the cookie claims (decisions 060 and 061).
describe('the session link of a Wallet pass', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function linkFromThePass() {
    const visit = await visitorWithWalletPasses();
    server = visit.server;
    const pass = passJsonOf(readPkpass((await visit.requestPass()).rawPayload));
    const [barcode] = pass['barcodes'] as { message: string }[];
    return { ...visit, link: new URL(barcode?.message ?? '') };
  }

  it('opens the session in a browser without the cookie, whose scan of the exit QR then finds it as in #57', async () => {
    const { link, claim, scanExit, webEntries } = await linkFromThePass();

    const claimed = await claim(link.hash.slice(1));
    const exit = await scanExit(claimedCookieOf(claimed.headers['set-cookie']));

    expect(link.pathname).toBe('/session');
    expect(claimed.statusCode).toBe(204);
    expect(exit.statusCode).toBe(200);
    expect(exit.json()).toMatchObject({ session: { kind: 'receipt', lotName: 'Parking Démo' } });
    expect(webEntries.exitClosings.closings).toMatchObject([{ sessionId: fakeSessionId(1) }]);
  });

  it('shows the receipt once the session is closed', async () => {
    const { link, claim, show, webEntries } = await linkFromThePass();
    webEntries.sessions.closePaid(fakeSessionId(1), { exitedAt: new Date(), capturedCents: 75, surplusPaidCents: 0, unpaidCents: 0 });

    const claimed = await claim(link.hash.slice(1));
    const shown = await show(claimedCookieOf(claimed.headers['set-cookie']));

    expect(shown.json()).toMatchObject({ session: { kind: 'receipt', lotName: 'Parking Démo', totalCents: 75 } });
  });
});
