import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FastifyBaseLogger } from 'fastify';
import { reportLimitReached } from '../../src/http/reportLimitReached.ts';
import { createSlidingWindowLimiter } from '../../src/http/slidingWindowLimiter.ts';

const LINE = 'driver reached a request limit';
const WINDOW_MILLISECONDS = 10 * 60 * 1000;

describe('reportLimitReached', () => {
  const warn = vi.fn();
  const log = { warn } as unknown as FastifyBaseLogger;
  const report = { name: 'entries', windowMilliseconds: WINDOW_MILLISECONDS, log } as const;

  beforeEach(() => {
    warn.mockClear();
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterEach(() => vi.useRealTimers());

  it('stays silent while the driver is under the limit', () => {
    const limiter = reportLimitReached(createSlidingWindowLimiter(2, WINDOW_MILLISECONDS), report);

    expect([limiter.allow('d1'), limiter.allow('d1')]).toEqual([true, true]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('writes one line for a run of refusals, then a new one once the window has passed', () => {
    const limiter = reportLimitReached(createSlidingWindowLimiter(1, WINDOW_MILLISECONDS), report);
    limiter.allow('d1');

    expect([limiter.allow('d1'), limiter.allow('d1'), limiter.allow('d1')]).toEqual([false, false, false]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith({ driverId: 'd1', limit: 'entries' }, LINE);

    vi.setSystemTime(Date.now() + WINDOW_MILLISECONDS);
    limiter.allow('d1');
    limiter.allow('d1');

    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('reports each driver on their own', () => {
    const limiter = reportLimitReached(createSlidingWindowLimiter(1, WINDOW_MILLISECONDS), report);
    ['d1', 'd2', 'd1', 'd2'].forEach((driverId) => limiter.allow(driverId));

    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('still gives back an attempt', () => {
    const limiter = reportLimitReached(createSlidingWindowLimiter(1, WINDOW_MILLISECONDS), report);
    limiter.allow('d1');
    limiter.refund('d1');

    expect(limiter.allow('d1')).toBe(true);
  });
});
