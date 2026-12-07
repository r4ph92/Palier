import fastifyCookie from '@fastify/cookie';
import type { WebExitRequest, WebSessionResponse } from '@palier/shared-types';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { ExitSettlement } from '../../domain/exits/exitParking.ts';
import type { EntryGateRepository } from '../../domain/entries/EntryGateRepository.ts';
import type { Clock } from '../../domain/time/Clock.ts';
import { WEB_ENTRY_WINDOW_MILLISECONDS, WEB_EXIT_LIMIT } from '../../domain/webEntries/webEntryLimits.ts';
import type { WebSessionFinder } from '../../domain/webEntries/WebSessionFinder.ts';
import { deliverQuietly, type VisitorEmails } from '../../domain/webEntries/VisitorEmails.ts';
import { leaveByExitQr, type WebExit } from '../../domain/webExits/leaveByExitQr.ts';
import { WebExitRefusedError } from '../../domain/webExits/WebExitRefusedError.ts';
import { createSlidingWindowLimiter, type SlidingWindowLimiter } from '../slidingWindowLimiter.ts';
import { webEntryQrRequestSchema, webSessionResponseSchema } from '../schemas/webEntrySchemas.ts';
import { AfterResponse } from './afterResponse.ts';
import { handleWebExitError } from './handleWebExitError.ts';
import { readWebSessionToken } from './webSessionCookie.ts';

export interface WebExitRouteDependencies {
  readonly gates: { readonly gates: EntryGateRepository };
  readonly sessions: WebSessionFinder;
  // The app's exit closings and card authorizer: the web exit captures and opens exactly as the app's does.
  readonly exits: ExitSettlement;
  readonly clock: Clock;
  // #58: the receipt by email once this exit took the payment.
  readonly visitorEmails: VisitorEmails | null;
}

interface ExitRoute {
  readonly Body: WebExitRequest;
}

// #57: under /v1/web, so the cookie comes with it; SameSite=Lax keeps another site's form from posting it here.
export function registerWebExitRoutes(server: FastifyInstance, dependencies: WebExitRouteDependencies): void {
  const limiter = createSlidingWindowLimiter(WEB_EXIT_LIMIT, WEB_ENTRY_WINDOW_MILLISECONDS);
  const receiptEmails = new AfterResponse();
  void server.register(async (scope) => {
    await scope.register(fastifyCookie);
    scope.setErrorHandler(handleWebExitError);
    scope.post<ExitRoute>(
      '/v1/web/exits',
      { schema: { body: webEntryQrRequestSchema, response: { 200: webSessionResponseSchema } }, onResponse: receiptEmails.run },
      (request, reply) => leave(request, reply, { dependencies, limiter, receiptEmails }),
    );
  });
}

interface ExitContext {
  readonly dependencies: WebExitRouteDependencies;
  readonly limiter: SlidingWindowLimiter;
  readonly receiptEmails: AfterResponse;
}

async function leave(request: FastifyRequest<ExitRoute>, reply: FastifyReply, { dependencies, limiter, receiptEmails }: ExitContext): Promise<WebSessionResponse> {
  if (!limiter.allow(request.ip)) {
    throw new WebExitRefusedError('TOO_MANY_EXITS');
  }
  const { gates, sessions, exits, clock } = dependencies;
  const left = await leaveByExitQr({ ...exits, gates: gates.gates, sessions }, { qrContent: request.body.qrContent, token: readWebSessionToken(request), clock });
  scheduleReceiptEmail(request, left, { visitorEmails: dependencies.visitorEmails, receiptEmails });
  void reply.header('cache-control', 'no-store');
  // A session that just left has no link worth texting (#59).
  return { session: left.view, textLink: false, walletPass: 'none' };
}

interface ReceiptEmailing {
  readonly visitorEmails: VisitorEmails | null;
  readonly receiptEmails: AfterResponse;
}

function scheduleReceiptEmail(request: FastifyRequest, { paidNow }: WebExit, { visitorEmails, receiptEmails }: ReceiptEmailing): void {
  if (visitorEmails === null || paidNow === null) {
    return;
  }
  receiptEmails.schedule(request, () => deliverQuietly(() => visitorEmails.sendReceipt(paidNow), { sessionId: paidNow.sessionId, log: request.log, subject: 'receipt email' }));
}
