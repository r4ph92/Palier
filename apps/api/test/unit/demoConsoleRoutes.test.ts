import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/http/buildServer.ts';
import { DEMO_ASSETS, demoAssetUrl } from '../../src/http/demo/demoAssets.ts';
import { DEMO_SECURITY_HEADERS } from '../../src/http/demo/demoConsoleRoutes.ts';
import { serverDependencies } from './fakes/serverDependencies.ts';

const CONSOLE_ASSETS = Object.entries(DEMO_ASSETS).map(([fileName, asset]) => [demoAssetUrl(fileName), asset.contentType] as const);

describe('demo console assets', () => {
  // A module the page imports but the server does not serve leaves the whole console dead.
  it('serves every script file of the console folder', () => {
    const folder = new URL('../../src/http/demo/', import.meta.url);
    const scripts = readdirSync(folder).filter((name) => name.endsWith('.js'));

    expect(scripts.filter((name) => !(name in DEMO_ASSETS))).toEqual([]);
    for (const name of scripts) {
      const imported = [...readFileSync(new URL(name, folder), 'utf8').matchAll(/from '\.\/([\w]+\.js)'/g)].map((match) => match[1] ?? '');
      expect(imported.filter((file) => !(file in DEMO_ASSETS))).toEqual([]);
    }
  });

});

describe('demo console', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  it.each(CONSOLE_ASSETS)('serves %s in demo mode with the console headers', async (url, contentType) => {
    server = buildServer(serverDependencies({ settings: { demoMode: true } }));

    const response = await server.inject({ method: 'GET', url });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain(contentType);
    expect(response.headers).toMatchObject(DEMO_SECURITY_HEADERS);
  });

  it.each(CONSOLE_ASSETS)('cuts %s off from the page that opened it', async (url) => {
    server = buildServer(serverDependencies({ settings: { demoMode: true } }));

    const response = await server.inject({ method: 'GET', url });

    expect(response.headers['cross-origin-opener-policy']).toBe('same-origin');
  });

  it.each(CONSOLE_ASSETS)('does not exist outside demo mode: %s', async (url) => {
    server = buildServer(serverDependencies());

    const response = await server.inject({ method: 'GET', url });

    expect(response.statusCode).toBe(404);
  });

  it('refuses to be framed by browsers that ignore the frame-ancestors policy', () => {
    expect(DEMO_SECURITY_HEADERS['x-frame-options']).toBe('DENY');
  });

  it('lets the page load scripts, styles, fonts and data only from itself', () => {
    expect(DEMO_SECURITY_HEADERS['content-security-policy']).toBe(
      "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    );
  });

  it('serves the page, its scripts and the fonts of the design direction', () => {
    expect(CONSOLE_ASSETS.map(([url]) => url)).toEqual(
      expect.arrayContaining([
        '/demo/console',
        '/demo/console.js',
        '/demo/Archivo_400Regular.ttf',
        '/demo/Archivo_600SemiBold.ttf',
        '/demo/IBMPlexMono_400Regular.ttf',
        '/demo/IBMPlexMono_500Medium.ttf',
      ]),
    );
  });

  it('declares in the stylesheet every font it serves', async () => {
    server = buildServer(serverDependencies({ settings: { demoMode: true } }));

    const stylesheet = (await server.inject({ method: 'GET', url: '/demo/console.css' })).body;
    const fontUrls = CONSOLE_ASSETS.filter(([, contentType]) => contentType === 'font/ttf').map(([url]) => url);

    expect(fontUrls).toHaveLength(4);
    for (const fontUrl of fontUrls) {
      expect(stylesheet).toContain(`url('${fontUrl}')`);
    }
  });

  it('has no inline script or style that the policy would block', async () => {
    server = buildServer(serverDependencies({ settings: { demoMode: true } }));

    const page = (await server.inject({ method: 'GET', url: '/demo/console' })).body;

    expect(page).not.toMatch(/<script(?![^>]*\ssrc=)[^>]*>/);
    expect(page).not.toMatch(/<style|\sstyle=|\son[a-z]+=/);
  });

  it('starts with a skip link to the main content', async () => {
    server = buildServer(serverDependencies({ settings: { demoMode: true } }));

    const page = (await server.inject({ method: 'GET', url: '/demo/console' })).body;

    expect(page).toMatch(/<body>\s*<a class="skip-link" href="#content"/);
    expect(page).toContain('<main id="content" tabindex="-1">');
  });

  it('asks for the device key in a password field that browsers do not fill or remember', async () => {
    server = buildServer(serverDependencies({ settings: { demoMode: true } }));

    const page = (await server.inject({ method: 'GET', url: '/demo/console' })).body;

    expect(page).toMatch(/<input id="device-key"[^>]*type="password"[^>]*autocomplete="off"/);
    expect(page).not.toContain('<form');
  });
});
