import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createSlidingWindowLimiter } from '../../src/http/slidingWindowLimiter.ts';
import { requestSpotHold, type SpotHoldRequestDependencies } from '../../src/domain/spotHolds/requestSpotHold.ts';
import { SpotHoldRefusedError } from '../../src/domain/spotHolds/SpotHoldRefusedError.ts';
import { PARKING_DEMO_ID } from '../../src/seed/fixtures/parkingDemo.ts';
import { configureServer } from './configureServer.ts';
import { julie } from './fakeDriverRepository.ts';
import { readyDriver } from './fakes/readyDriver.ts';
import { FakeSpotHoldRepository } from './fakes/fakeSpotHolds.ts';

const attempt = { driverId: julie.id, lotId: PARKING_DEMO_ID };

async function reasonOf(promise: Promise<unknown>): Promise<string | undefined> {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  return error instanceof SpotHoldRefusedError ? error.reason : undefined;
}

function alreadyInside(burstLimit: number) {
  const reads = { count: 0 };
  const dependencies: SpotHoldRequestDependencies = {
    eligibility: {
      check: () => {
        reads.count += 1;
        return Promise.reject(new SpotHoldRefusedError('ALREADY_INSIDE'));
      },
    },
    spotHolds: new FakeSpotHoldRepository(),
    attempts: createSlidingWindowLimiter(10, 600_000),
    bursts: createSlidingWindowLimiter(burstLimit, 60_000),
    clock: () => new Date(),
  };
  return { dependencies, reads };
}

describe('the hold burst limit', () => {
  afterEach(() => vi.useRealTimers());

  it('refuses once the limit is used, before reading eligibility', async () => {
    const { dependencies, reads } = alreadyInside(2);
    await reasonOf(requestSpotHold(dependencies, attempt));
    await reasonOf(requestSpotHold(dependencies, attempt));

    expect(await reasonOf(requestSpotHold(dependencies, attempt))).toBe('TOO_MANY_HOLD_ATTEMPTS');
    expect(reads.count).toBe(2);
  });

  it('counts each driver on their own', async () => {
    const { dependencies } = alreadyInside(1);
    await reasonOf(requestSpotHold(dependencies, attempt));

    expect(await reasonOf(requestSpotHold(dependencies, { ...attempt, driverId: 'someone-else' }))).toBe('ALREADY_INSIDE');
  });

  it('answers the usual way again a minute later', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { dependencies } = alreadyInside(1);
    await reasonOf(requestSpotHold(dependencies, attempt));
    expect(await reasonOf(requestSpotHold(dependencies, attempt))).toBe('TOO_MANY_HOLD_ATTEMPTS');

    vi.setSystemTime(Date.now() + 60_000);

    expect(await reasonOf(requestSpotHold(dependencies, attempt))).toBe('ALREADY_INSIDE');
  });
});

describe('the hold burst limit over HTTP', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function startWithJulieReady() {
    const configured = configureServer({ testSignInEnabled: true });
    server = configured.server;
    const headers = await readyDriver(configured.driverRepository, configured.vehicleRepository);
    const hold = () => server.inject({ method: 'POST', url: `/v1/lots/${PARKING_DEMO_ID}/holds`, headers });
    return { headers, hold, spotHolds: configured.spotHolds };
  }

  it('throttles repeated second holds with a 429 and Retry-After, and keeps the existing hold', async () => {
    const { hold, headers, spotHolds } = await startWithJulieReady();
    await hold();
    for (let request = 0; request < 19; request += 1) {
      expect((await hold()).json()).toMatchObject({ error: 'HOLD_ALREADY_EXISTS' });
    }

    const throttled = await hold();
    const current = await server.inject({ method: 'GET', url: '/v1/me/hold', headers });

    expect(throttled.statusCode).toBe(429);
    expect(throttled.headers['retry-after']).toBe('600');
    expect(throttled.json()).toMatchObject({ error: 'TOO_MANY_HOLD_ATTEMPTS' });
    expect(spotHolds.drafts).toHaveLength(1);
    expect(current.json()).toMatchObject({ spotHold: { lotName: 'Parking Démo' } });
  });

  it('keeps hold, release, hold again under the limit', async () => {
    const { hold, headers } = await startWithJulieReady();
    for (let round = 0; round < 3; round += 1) {
      const placed = await hold();
      expect(placed.statusCode).toBe(201);
      await server.inject({ method: 'DELETE', url: `/v1/holds/${placed.json<{ spotHoldId: string }>().spotHoldId}`, headers });
    }
  });
});
