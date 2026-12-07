import fastifyCookie from '@fastify/cookie';
import type { WebSessionClaimRequest } from '@palier/shared-types';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Clock } from '../../domain/time/Clock.ts';
import { findWebSession, isOpenWebSession, isEnteredOpenWebSession, webSessionViewOf } from '../../domain/webEntries/findWebSession.ts';
import type { WebSessionFinder, WebSessionRecord } from '../../domain/webEntries/WebSessionFinder.ts';
import type { WebSessionMessaging } from '../../domain/webEntries/WebSessionMessaging.ts';
import type { WebWalletPasses } from '../../domain/walletPasses/WebWalletPasses.ts';
import { webSessionResponseSchema } from '../schemas/webEntrySchemas.ts';
import { webSessionClaimRequestSchema } from '../schemas/webSessionLinkSchemas.ts';
import { SESSION_NOT_FOUND_BODY } from '../sessionNotFound.ts';
import { walletPassOffer } from './walletPassOffer.ts';
import { readWebSessionToken, setWebSessionCookie } from './webSessionCookie.ts';

const NO_CONTENT = 204;

export interface WebSessionRouteDependencies {
  readonly sessions: WebSessionFinder;
  readonly clock: Clock;
  readonly secureCookies: boolean;
  readonly messaging: WebSessionMessaging | null;
  readonly walletPasses: WebWalletPasses | null;
}

interface ClaimRoute {
  readonly Body: WebSessionClaimRequest;
}

// The cookie is the only input (Q45): no path or query parameter is read, so a spot number in the link finds nothing.
// No limit by address on either route: a 32-byte token cannot be guessed, and the open page refreshes the amount every minute.
export function registerWebSessionRoutes(server: FastifyInstance, dependencies: WebSessionRouteDependencies): void {
  void server.register(async (scope) => {
    await scope.register(fastifyCookie);
    scope.get('/v1/web/session', { schema: { response: { 200: webSessionResponseSchema } } }, (request, reply) => showSession(request, reply, dependencies));
    scope.post<ClaimRoute>('/v1/web/session/claim', { schema: { body: webSessionClaimRequestSchema } }, (request, reply) => claimSession(request, reply, dependencies));
  });
}

async function showSession(request: FastifyRequest, reply: FastifyReply, { sessions, clock, messaging, walletPasses }: WebSessionRouteDependencies): Promise<FastifyReply> {
  const now = clock();
  const record = await findWebSession(sessions, { token: readWebSessionToken(request), now });
  void reply.header('cache-control', 'no-store');
  if (record === null) {
    return reply.status(SESSION_NOT_FOUND_BODY.statusCode).send(SESSION_NOT_FOUND_BODY);
  }
  return reply.send({
    session: webSessionViewOf(record, now),
    textLink: messaging !== null && isEnteredOpenWebSession(record),
    walletPass: walletPassOffer(request, record, walletPasses),
  });
}

// #59: the page sends the token from a texted link's fragment; the cookie then finds the session on every later visit (057 addendum).
async function claimSession(request: FastifyRequest<ClaimRoute>, reply: FastifyReply, dependencies: WebSessionRouteDependencies): Promise<FastifyReply> {
  const { token } = request.body;
  const claimed = await findWebSession(dependencies.sessions, { token, now: dependencies.clock() });
  if (claimed === null) {
    return reply.status(SESSION_NOT_FOUND_BODY.statusCode).send(SESSION_NOT_FOUND_BODY);
  }
  if (!(await holdsAnotherOpenSession(request, claimed, dependencies))) {
    setWebSessionCookie(reply, token, dependencies.secureCookies);
  }
  return reply.status(NO_CONTENT).send();
}

// A hostile link must never erase the proof of a visitor who is parked: their cookie stays, and the page shows their own session.
async function holdsAnotherOpenSession(request: FastifyRequest, claimed: WebSessionRecord, { sessions, clock }: WebSessionRouteDependencies): Promise<boolean> {
  const current = await findWebSession(sessions, { token: readWebSessionToken(request), now: clock() });
  return current !== null && current.id !== claimed.id && isOpenWebSession(current);
}
