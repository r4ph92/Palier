import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/http/buildServer.ts';
import { gateQrLink } from '../../src/domain/entries/gateToken.ts';
import { WEB_PAGE_ASSETS, webPageAssetUrls } from '../../src/http/web/webPageAssets.ts';
import { WEB_PAGE_SECURITY_HEADERS } from '../../src/http/web/webPageRoutes.ts';
import { QR_LINK_PREFIX } from '@palier/shared-types/entryLink';
import { configureServer } from './configureServer.ts';
import { ENTREE_DEMO_SECRET, entreeDemoGate } from './fakes/entryFakes.ts';
import { serverDependencies } from './fakes/serverDependencies.ts';

const PAGE_FOLDER = new URL('../../src/http/web/page/', import.meta.url);
const entreeDemoPath = `/q/${gateQrLink(entreeDemoGate.id, ENTREE_DEMO_SECRET).slice(QR_LINK_PREFIX.length)}`;
const PAGE_FILES = Object.entries(WEB_PAGE_ASSETS).flatMap(([fileName, asset]) =>
  webPageAssetUrls(fileName).map((url) => [url.replace(':token', 'token').replace(':ignored', 'A-1'), asset.contentType] as const),
);

describe('web entry page', () => {
  let server: FastifyInstance | undefined;

  afterEach(() => server?.close());

  // A module the page imports but the server does not serve leaves the whole page dead.
  it('serves every script of the page folder and every module they import', () => {
    const scripts = readdirSync(PAGE_FOLDER).filter((name) => name.endsWith('.js'));

    expect(scripts.filter((name) => !(name in WEB_PAGE_ASSETS))).toEqual([]);
    for (const name of scripts) {
      const imported = [...readFileSync(new URL(name, PAGE_FOLDER), 'utf8').matchAll(/from '\.\/([\w]+\.js)'/g)].map((match) => match[1] ?? '');
      expect(imported.filter((file) => !(file in WEB_PAGE_ASSETS))).toEqual([]);
    }
  });

  it('opens at the path of the printed QR link, so the camera lands on it', async () => {
    server = configureServer().server;

    const response = await server.inject({ method: 'GET', url: entreeDemoPath });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/html');
    expect(response.body).toContain('<script type="module" src="/web/entryPage.js"></script>');
  });

  it.each(PAGE_FILES)('serves %s with the page headers', async (url, contentType) => {
    server = configureServer().server;

    const response = await server.inject({ method: 'GET', url });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain(contentType);
    expect(response.headers).toMatchObject(WEB_PAGE_SECURITY_HEADERS);
  });

  it('lets only Stripe.js and its frames in from another origin, and is never framed', () => {
    const policy = WEB_PAGE_SECURITY_HEADERS['content-security-policy'];

    expect(policy).toContain("script-src 'self' https://js.stripe.com https://*.js.stripe.com;");
    expect(policy).toContain('frame-src https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com;');
    expect(policy).toContain("connect-src 'self' https://api.stripe.com;");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toContain('unsafe');
  });

  it('opens the session page at /session, and the same page when a spot number follows it', async () => {
    server = configureServer().server;

    for (const url of ['/session', '/session/A-1', '/session?spot=A-1']) {
      const response = await server.inject({ method: 'GET', url });

      expect(response.statusCode).toBe(200);
      expect(response.body).toContain('<script type="module" src="/web/sessionPage.js"></script>');
      expect(response.body).not.toContain('A-1');
    }
  });

  it('does not exist on a server built without the web entry', async () => {
    server = buildServer(serverDependencies());

    const response = await server.inject({ method: 'GET', url: entreeDemoPath });

    expect(response.statusCode).toBe(404);
  });
});
