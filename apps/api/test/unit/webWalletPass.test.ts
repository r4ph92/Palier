import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { TEST_WEB_ORIGIN } from './configureServer.ts';
import { passJsonOf, readPkpass, signatureVerifies, unlistedOrAlteredFiles } from './fakes/pkpassReader.ts';
import { developmentCredentials } from './fakes/walletPassFakes.ts';
import { visitorWithWalletPasses } from './fakes/walletPassVisit.ts';
import { SESSION_NOT_FOUND } from './fakes/webSessionVisit.ts';
import { fakeSessionId } from './fakes/entryFakes.ts';
import { VISITOR_INTENT } from './fakes/webEntryFakes.ts';

const THIRTY_DAYS_MILLISECONDS = 30 * 24 * 60 * 60 * 1000;

// #60 (decision 061): the visitor's cookie gets a .pkpass carrying the #59 session link, signed by the development signer.
describe('GET /v1/web/session/pass', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function visitor() {
    const visit = await visitorWithWalletPasses();
    server = visit.server;
    return visit;
  }

  it('serves a .pkpass for Parking Démo, spot A-1, with the entry time and the session link in the QR and on the back', async () => {
    const { requestPass, token, now } = await visitor();

    const response = await requestPass();
    const pass = passJsonOf(readPkpass(response.rawPayload));
    const link = `${TEST_WEB_ORIGIN}/session#${token}`;

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('application/vnd.apple.pkpass');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(pass).toMatchObject({
      description: 'Parking Démo — place A-1',
      barcodes: [{ format: 'PKBarcodeFormatQR', message: link, altText: 'Lien au dos du passe' }],
      generic: {
        primaryFields: [{ key: 'lot', value: 'Parking Démo' }],
        secondaryFields: [
          { key: 'spot', label: 'Place', value: 'A-1' },
          { key: 'entered', label: 'Entrée', value: now().toISOString() },
        ],
        backFields: [{ key: 'session', label: 'Ouvrir ma session', value: link, attributedValue: `<a href="${link}">Ouvrir ma session</a>` }],
      },
    });
  });

  it('lists every file in the manifest and signs it with the signer certificate', async () => {
    const { requestPass } = await visitor();

    const files = readPkpass((await requestPass()).rawPayload);

    expect([...files.keys()].sort()).toEqual(['icon.png', 'icon@2x.png', 'icon@3x.png', 'manifest.json', 'pass.json', 'signature']);
    expect(unlistedOrAlteredFiles(files)).toEqual([]);
    expect(signatureVerifies(files, developmentCredentials().signerCertificate)).toBe(true);
  });

  it('fails the signature check once the manifest is altered, so the check proves something', async () => {
    const { requestPass } = await visitor();
    const files = readPkpass((await requestPass()).rawPayload);

    files.set('manifest.json', Buffer.from(String(files.get('manifest.json')).replace('}', ',"extra.png":"0"}')));

    expect(signatureVerifies(files, developmentCredentials().signerCertificate)).toBe(false);
  });

  it('carries no plate, card, amount or session id, is never shared, never updated, and expires with the link', async () => {
    const { requestPass, token, now } = await visitor();

    const pass = passJsonOf(readPkpass((await requestPass()).rawPayload));

    expect(pass['serialNumber']).toBe(createHash('sha256').update(`wallet-pass:${token}`).digest('hex'));
    expect(pass['sharingProhibited']).toBe(true);
    expect(pass['expirationDate']).toBe(new Date(now().getTime() + THIRTY_DAYS_MILLISECONDS).toISOString());
    expect(pass).not.toHaveProperty('webServiceURL');
    expect(pass).not.toHaveProperty('authenticationToken');
    expect(pass).not.toHaveProperty('locations');
    for (const secret of ['4242', VISITOR_INTENT, fakeSessionId(1), '$', 'amount']) {
      expect(JSON.stringify(pass)).not.toContain(secret);
    }
    expect(pass).toMatchObject({ passTypeIdentifier: developmentCredentials().passTypeIdentifier, teamIdentifier: developmentCredentials().teamIdentifier });
  });

  it('labels the pass in English when the page is in English', async () => {
    const { requestPass } = await visitor();

    const pass = passJsonOf(readPkpass((await requestPass(undefined, { language: 'en' })).rawPayload));

    expect(pass).toMatchObject({
      description: 'Parking Démo — spot A-1',
      barcodes: [{ altText: 'Link on the back of the pass' }],
      generic: {
        secondaryFields: [{ label: 'Spot' }, { label: 'Entered' }],
        backFields: [{ label: 'Open my session' }],
      },
    });
  });

  it.each([
    ['an altered cookie', (cookie: string) => `${cookie.slice(0, -1)}${cookie.endsWith('A') ? 'B' : 'A'}`],
    ['a spot number for a cookie', () => 'palier_web_session=A-1'],
    ['no cookie', () => null],
  ])('answers « Session introuvable » and no pass for %s', async (_case, cookieFrom) => {
    const { requestPass, cookie } = await visitor();

    const response = await requestPass(cookieFrom(cookie));

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual(SESSION_NOT_FOUND);
    expect(response.headers['content-type']).not.toContain('pkpass');
  });
});
