import type { FastifyBaseLogger } from 'fastify';
import { createSlidingWindowLimiter, type SlidingWindowLimiter } from './slidingWindowLimiter.ts';

export type DriverLimiter = Pick<SlidingWindowLimiter, 'allow' | 'refund'>;

export type DriverLimitName = 'entries' | 'entry-quotes' | 'hold-attempts' | 'hold-bursts' | 'parked-answers' | 'parked-signals' | 'spot-reports';

export interface LimitReport {
  readonly name: DriverLimitName;
  readonly windowMilliseconds: number;
  readonly log: FastifyBaseLogger;
}

// Writes one warning the first time a driver is refused within a window, so a burst of refusals does not fill the log.
// The line carries the driver's internal id and the limit's name, nothing else (docs/privacy-notice.md).
export function allowReportingLimit(limiter: Pick<DriverLimiter, 'allow'>, { name, windowMilliseconds, log }: LimitReport): (driverId: string) => boolean {
  const firstRefusals = createSlidingWindowLimiter(1, windowMilliseconds);
  return (driverId) => {
    if (limiter.allow(driverId)) {
      return true;
    }
    if (firstRefusals.allow(driverId)) {
      log.warn({ driverId, limit: name }, 'driver reached a request limit');
    }
    return false;
  };
}

export function reportLimitReached(limiter: DriverLimiter, report: LimitReport): DriverLimiter {
  return { allow: allowReportingLimit(limiter, report), refund: (driverId) => limiter.refund(driverId) };
}
