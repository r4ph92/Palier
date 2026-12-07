import fastifyCookie from '@fastify/cookie';
import type { WebExitRequest, WebSessionResponse } from '@palier/shared-types';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { ExitSettlement } from '../../domain/exits/exitParking.ts';
import type { EntryGateRepository } from '../../domain/entries/EntryGateRepository.ts';
import type { Clock } from '../../domain/time/Clock.ts';
import { WEB_ENTRY_WINDOW_MILLISECONDS, WEB_EXIT_LIMIT } from '../../domain/webEntries/webEntryLimits.ts';
import type { WebSessionFinder } from '../../domain/webEntries/WebSessionFinder.ts';
import { leaveByExitQr } from '../../domain/webExits/leaveByExitQr.ts';
import { WebExitRefusedError } from '../../domain/webExits/WebExitRefusedError.ts';
import { createSlidingWindowLimiter, type SlidingWindowLimiter } from '../slidingWindowLimiter.ts';
import { webEntryQrRequestSchema, webSessionResponseSchema } from '../schemas/webEntrySchemas.ts';
import { handleWebExitError } from './handleWebExitError.ts';
import { readWebSessionToken } from './webSessionCookie.ts';

export interface WebExitRouteDependencies {
  readonly gates: { readonly gates: EntryGateRepository };
  readonly sessions: WebSessionFinder;
  // The app's exit closings and card authorizer: the web exit captures and opens exactly as the app's does.
  readonly exits: ExitSettlement;
  readonly clock: Clock;
}

interface ExitRoute {
  readonly Body: WebExitRequest;
}

// #57: under /v1/web, so the cookie comes with it; SameSite=Lax keeps another site's form from posting it here.
export function registerWebExitRoutes(server: FastifyInstance, dependencies: WebExitRouteDependencies): void {
  const limiter = createSlidingWindowLimiter(WEB_EXIT_LIMIT, WEB_ENTRY_WINDOW_MILLISECONDS);
  void server.register(async (scope) => {
    await scope.register(fastifyCookie);
    scope.setErrorHandler(handleWebExitError);
    scope.post<ExitRoute>('/v1/web/exits', { schema: { body: webEntryQrRequestSchema, response: { 200: webSessionResponseSchema } } }, (request, reply) =>
      leave(request, reply, { dependencies, limiter }),
    );
  });
}

interface ExitContext {
  readonly dependencies: WebExitRouteDependencies;
  readonly limiter: SlidingWindowLimiter;
}

async function leave(request: FastifyRequest<ExitRoute>, reply: FastifyReply, { dependencies, limiter }: ExitContext): Promise<WebSessionResponse> {
  if (!limiter.allow(request.ip)) {
    throw new WebExitRefusedError('TOO_MANY_EXITS');
  }
  const { gates, sessions, exits, clock } = dependencies;
  const session = await leaveByExitQr({ ...exits, gates: gates.gates, sessions }, { qrContent: request.body.qrContent, token: readWebSessionToken(request), clock });
  void reply.header('cache-control', 'no-store');
  // A session that just left has no link worth texting (#59).
  return { session, textLink: false, walletPass: 'none' };
}
