import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSlidingWindowLimiter } from '../../src/http/slidingWindowLimiter.ts';

const MINUTE = 60 * 1000;

describe('sliding window limiter', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-01-01T00:00:00Z') }));
  afterEach(() => vi.useRealTimers());

  it('refuses the attempt after the limit within the window', () => {
    const limiter = createSlidingWindowLimiter(2, MINUTE);

    expect([limiter.allow('a'), limiter.allow('a'), limiter.allow('a')]).toEqual([true, true, false]);
  });

  it('allows the key again once its latest attempt is refunded', () => {
    const limiter = createSlidingWindowLimiter(1, MINUTE);
    limiter.allow('a');
    limiter.refund('a');

    expect(limiter.allow('a')).toBe(true);
  });

  it('counts each key on its own', () => {
    const limiter = createSlidingWindowLimiter(1, MINUTE);
    limiter.allow('a');

    expect(limiter.allow('b')).toBe(true);
  });

  it('forgets an address whose attempts have all left the window', () => {
    const limiter = createSlidingWindowLimiter(1, MINUTE);
    limiter.allow('a');
    vi.setSystemTime(new Date(Date.parse('2026-01-01T00:00:00Z') + MINUTE));
    limiter.allow('b');

    expect(limiter.trackedKeys).toBe(1);
  });

  it('allows the key again once its attempts leave the window', () => {
    const limiter = createSlidingWindowLimiter(1, MINUTE);
    limiter.allow('a');
    vi.setSystemTime(new Date(Date.parse('2026-01-01T00:00:00Z') + MINUTE));

    expect(limiter.allow('a')).toBe(true);
  });
});
