import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { driverLimit } from '../../src/http/driverLimit.ts';
import { requireDriver } from '../../src/http/requireDriver.ts';
import { createSlidingWindowLimiter } from '../../src/http/slidingWindowLimiter.ts';
import { authorizationFor, FakeDriverRepository, julie, marc } from './fakeDriverRepository.ts';

const MINUTE = 60 * 1000;
const RETRY_AFTER_SECONDS = 600;
const REFUSAL = { statusCode: 429, error: 'TOO_MANY_TESTS', message: 'Too many attempts. Try again in a few minutes.' } as const;

describe('driverLimit preHandler', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function rig(limit: number) {
    const driverRepository = new FakeDriverRepository();
    const handler = vi.fn();
    server = Fastify();
    const preHandler = driverLimit(createSlidingWindowLimiter(limit, MINUTE), REFUSAL, RETRY_AFTER_SECONDS);
    server.post('/limited', { onRequest: requireDriver(driverRepository.sessions), preHandler }, async () => {
      handler();
      return { done: true };
    });
    const send = async (driver = julie) =>
      server.inject({ method: 'POST', url: '/limited', headers: await authorizationFor(driverRepository, driver) });
    return { send, handler };
  }

  it('lets the driver through while under the limit', async () => {
    const { send, handler } = await rig(2);

    const responses = [await send(), await send()];

    expect(responses.map((response) => response.statusCode)).toEqual([200, 200]);
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('refuses the request past the limit with the given body and Retry-After, and the handler does not run', async () => {
    const { send, handler } = await rig(1);
    await send();

    const response = await send();

    expect(response.statusCode).toBe(429);
    expect(response.json()).toEqual(REFUSAL);
    expect(response.headers['retry-after']).toBe('600');
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('counts each driver on their own', async () => {
    const { send } = await rig(1);
    await send(julie);

    const response = await send(marc);

    expect(response.statusCode).toBe(200);
  });
});
