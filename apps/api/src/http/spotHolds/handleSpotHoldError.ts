import type { SpotHoldRefusalBody, SpotHoldRefusalCode } from '@palier/shared-types';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { SpotHoldRefusedError } from '../../domain/spotHolds/SpotHoldRefusedError.ts';
import { SPOT_HOLD_ATTEMPT_WINDOW_MINUTES } from '../../domain/spotHolds/spotHoldAttemptLimit.ts';
import { handleServerError } from '../handleServerError.ts';
import { logLotRefusalCause } from '../logLotRefusalCause.ts';

declare module 'fastify' {
  interface FastifyContextConfig {
    // What a path id that is not a UUID names on this route: a lot, or a hold.
    readonly invalidPathRefusal?: SpotHoldRefusalCode;
  }
}

// Retry-After is the longest window, which is always enough to clear both limits.
const RETRY_AFTER_SECONDS = SPOT_HOLD_ATTEMPT_WINDOW_MINUTES * 60;

const STATUS_BY_REASON: Record<SpotHoldRefusalCode, number> = {
  PREREQUISITES_MISSING: 409,
  HOLD_ALREADY_EXISTS: 409,
  ALREADY_INSIDE: 409,
  HOLD_QUOTA_REACHED: 409,
  NO_SUITABLE_SPOT: 409,
  LOT_NOT_FOUND: 404,
  LOT_NOT_IN_SERVICE: 409,
  HOLD_UNAVAILABLE: 503,
  TOO_MANY_HOLD_ATTEMPTS: 429,
  HOLD_NOT_FOUND: 404,
  HOLD_EXPIRED: 409,
};

export function handleSpotHoldError(error: FastifyError, request: FastifyRequest, reply: FastifyReply): FastifyReply {
  const refusal = refusalOf(error, request);
  if (refusal === undefined) {
    return handleServerError(error, request, reply);
  }
  logLotRefusalCause(refusal.cause, request, 'spot hold refused');
  const statusCode = STATUS_BY_REASON[refusal.reason];
  addRetryAfter(refusal, reply);
  const body: SpotHoldRefusalBody = { statusCode, error: refusal.reason, message: refusal.message };
  return reply.status(statusCode).send(body);
}

// The path carries the only input, a lot id or a hold id: one that is not a UUID names nothing.
function refusalOf(error: FastifyError, request: FastifyRequest): SpotHoldRefusedError | undefined {
  if (error instanceof SpotHoldRefusedError) {
    return error;
  }
  const notFound = request.routeOptions.config.invalidPathRefusal;
  return error.validation === undefined || notFound === undefined ? undefined : new SpotHoldRefusedError(notFound);
}

function addRetryAfter(refusal: SpotHoldRefusedError, reply: FastifyReply): void {
  if (refusal.reason === 'TOO_MANY_HOLD_ATTEMPTS') {
    reply.header('Retry-After', RETRY_AFTER_SECONDS);
  }
}
