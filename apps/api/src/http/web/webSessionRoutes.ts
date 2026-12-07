import fastifyCookie from '@fastify/cookie';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Clock } from '../../domain/time/Clock.ts';
import { findWebSession, webSessionViewOf } from '../../domain/webEntries/findWebSession.ts';
import type { WebSessionFinder } from '../../domain/webEntries/WebSessionFinder.ts';
import { webSessionResponseSchema } from '../schemas/webEntrySchemas.ts';
import { SESSION_NOT_FOUND_BODY } from '../sessionNotFound.ts';
import { readWebSessionToken } from './webSessionCookie.ts';

export interface WebSessionRouteDependencies {
  readonly sessions: WebSessionFinder;
  readonly clock: Clock;
}

// The cookie is the only input (Q45): no path or query parameter is read, so a spot number in the link finds nothing.
// No limit by address: a 32-byte token cannot be guessed, and the open page refreshes the amount every minute.
export function registerWebSessionRoutes(server: FastifyInstance, dependencies: WebSessionRouteDependencies): void {
  void server.register(async (scope) => {
    await scope.register(fastifyCookie);
    scope.get('/v1/web/session', { schema: { response: { 200: webSessionResponseSchema } } }, (request, reply) => showSession(request, reply, dependencies));
  });
}

async function showSession(request: FastifyRequest, reply: FastifyReply, { sessions, clock }: WebSessionRouteDependencies): Promise<FastifyReply> {
  const now = clock();
  const record = await findWebSession(sessions, { token: readWebSessionToken(request), now });
  void reply.header('cache-control', 'no-store');
  if (record === null) {
    return reply.status(SESSION_NOT_FOUND_BODY.statusCode).send(SESSION_NOT_FOUND_BODY);
  }
  return reply.send({ session: webSessionViewOf(record, now) });
}
