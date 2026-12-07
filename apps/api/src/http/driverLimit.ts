import type { FastifyReply, FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';
import type { RefusalBody } from './parkedRefusals.ts';
import { signedInDriver } from './requireDriver.ts';
import type { SlidingWindowLimiter } from './slidingWindowLimiter.ts';

// A preHandler, so it runs after the driver guards and the schema: a refused token or a malformed body counts nothing.
export function driverLimit<Code extends string>(limiter: SlidingWindowLimiter, refusal: RefusalBody<Code>, retryAfterSeconds?: number): preHandlerAsyncHookHandler {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (limiter.allow(signedInDriver(request).id)) {
      return;
    }
    if (retryAfterSeconds !== undefined) {
      reply.header('Retry-After', retryAfterSeconds);
    }
    return reply.status(refusal.statusCode).send(refusal);
  };
}
