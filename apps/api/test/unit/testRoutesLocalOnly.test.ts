import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance, InjectOptions } from 'fastify';
import { isLocalHostHeader, isLoopbackAddress } from '../../src/http/requireLocalRequest.ts';
import { configureServer } from './configureServer.ts';
import { julie } from './fakeDriverRepository.ts';
import { methodOf, TEST_ROUTES, urlOf } from './routeClassification.ts';

const NETWORK_ADDRESS = '192.168.1.20';
const nineFifteen = new Date(2026, 10, 4, 21, 17).toISOString();

describe('test routes reached from another machine', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  function startServer() {
    const configured = configureServer({ testSignInEnabled: true });
    server = configured.server;
    return configured;
  }

  function injectTestRoute(route: string, options: Partial<InjectOptions> = {}) {
    const payload = { now: nineFifteen, enteredAt: nineFifteen, driverId: julie.id };
    return server.inject({ method: methodOf(route) as 'GET', url: urlOf(route), payload, ...options });
  }

  it.each(TEST_ROUTES)('%s answers 404 with the unknown-route body to a network peer', async (route) => {
    startServer();
    const unknownRoute = await server.inject({ method: 'GET', url: '/v1/no-such-route', remoteAddress: NETWORK_ADDRESS });

    const response = await injectTestRoute(route, { remoteAddress: NETWORK_ADDRESS });

    expect(response.statusCode).toBe(404);
    expect(response.body).toBe(unknownRoute.body);
  });

  it.each(TEST_ROUTES)('%s answers 404 to a network peer claiming X-Forwarded-For 127.0.0.1', async (route) => {
    startServer();

    const response = await injectTestRoute(route, { remoteAddress: NETWORK_ADDRESS, headers: { 'x-forwarded-for': '127.0.0.1' } });

    expect(response.statusCode).toBe(404);
  });

  it('records no session for Julie when a network peer asks to sign her in', async () => {
    const { driverRepository } = startServer();

    await injectTestRoute('POST /v1/test/sign-in', { remoteAddress: NETWORK_ADDRESS });

    expect(driverRepository.sessions.activeTokenHashes).toEqual([]);
  });

  it('leaves the clock unchanged when a network peer sets it', async () => {
    const { testClock } = startServer();
    const before = testClock.now().getTime();

    await injectTestRoute('PUT /v1/test/clock', { remoteAddress: NETWORK_ADDRESS });

    expect(testClock.now().getTime()).not.toBe(new Date(nineFifteen).getTime());
    expect(testClock.now().getTime()).toBeGreaterThanOrEqual(before);
  });

  it('still answers 401 to a network peer asking for /v1/me without a token', async () => {
    startServer();

    const response = await server.inject({ method: 'GET', url: '/v1/me', remoteAddress: NETWORK_ADDRESS });

    expect(response.statusCode).toBe(401);
  });
});

describe('test routes reached from this machine', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  function startServer() {
    const configured = configureServer({ testSignInEnabled: true });
    server = configured.server;
    return configured;
  }

  it.each(['127.0.0.1', '::1', '::ffff:127.0.0.1'])('lists the drivers to the loopback peer %s', async (remoteAddress) => {
    startServer();

    const response = await server.inject({ method: 'GET', url: '/v1/test/drivers', remoteAddress });

    expect(response.statusCode).toBe(200);
  });

  it.each(['localhost:3000', '127.0.0.1:3000', '[::1]:3000', 'LOCALHOST'])('lists the drivers when the Host header is %s', async (host) => {
    startServer();

    const response = await server.inject({ method: 'GET', url: '/v1/test/drivers', headers: { host } });

    expect(response.statusCode).toBe(200);
  });

  it('answers 404 to a rebound name even from 127.0.0.1', async () => {
    startServer();

    const response = await server.inject({ method: 'GET', url: '/v1/test/drivers', headers: { host: 'palier-rebind.example:3000' } });

    expect(response.statusCode).toBe(404);
  });

  it('keeps all eleven sessions of Julie open after eleven test sign-ins', async () => {
    const { driverRepository } = startServer();
    const signIns = Array.from({ length: 11 }, (_unused, index) => (index < 10 ? '127.0.0.1' : '::1'));
    for (const remoteAddress of signIns) {
      await server.inject({ method: 'POST', url: '/v1/test/sign-in', payload: { driverId: julie.id }, remoteAddress });
    }

    expect(driverRepository.sessions.activeTokenHashes).toHaveLength(11);
  });
});

describe('loopback peer', () => {
  it.each(['127.0.0.1', '127.8.9.10', '::1', '::ffff:127.0.0.1'])('accepts %s', (address) => {
    expect(isLoopbackAddress(address)).toBe(true);
  });

  it.each([undefined, '', '192.168.1.20', '::ffff:192.168.1.20', '10.127.0.1', '::2', '0.0.0.0'])('refuses %s', (address) => {
    expect(isLoopbackAddress(address)).toBe(false);
  });
});

describe('local Host header', () => {
  it.each([undefined, '', 'palier-rebind.example', 'localhost.palier-rebind.example', 'julie@localhost', 'localhost:3000@evil', '[::2]:3000', '127.0.0.1.nip.io'])(
    'refuses %s',
    (host) => {
      expect(isLocalHostHeader(host)).toBe(false);
    },
  );
});
