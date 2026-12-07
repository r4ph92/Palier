import fastifyCookie from '@fastify/cookie';
import type { WebWalletPassQuery } from '@palier/shared-types';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { hashSessionToken } from '../../domain/sessions/sessionTokens.ts';
import { walletPassOf } from '../../domain/walletPasses/walletPassOf.ts';
import { WalletPassRefusedError } from '../../domain/walletPasses/WalletPassRefusedError.ts';
import type { WebWalletPasses } from '../../domain/walletPasses/WebWalletPasses.ts';
import { isEnteredOpenWebSession } from '../../domain/webEntries/findWebSession.ts';
import { WEB_WALLET_PASS_WINDOW_MILLISECONDS, WEB_WALLET_PASSES_PER_SESSION } from '../../domain/webEntries/webEntryLimits.ts';
import { webWalletPassQuerySchema } from '../schemas/webSessionLinkSchemas.ts';
import { SESSION_NOT_FOUND_BODY } from '../sessionNotFound.ts';
import { createSlidingWindowLimiter, type SlidingWindowLimiter } from '../slidingWindowLimiter.ts';
import { findOwnWebSession, type OwnWebSession } from './findOwnWebSession.ts';
import { handleWalletPassError } from './handleWalletPassError.ts';
import { isIPhoneRequest } from './walletPassOffer.ts';
import type { WebSessionRouteDependencies } from './webSessionRoutes.ts';

const PKPASS = 'application/vnd.apple.pkpass';
const PASS_FILE = 'attachment; filename="palier.pkpass"';

interface PassRoute {
  readonly Querystring: WebWalletPassQuery;
}

interface PassExchange {
  readonly request: FastifyRequest<PassRoute>;
  readonly reply: FastifyReply;
}

// #60: the cookie is the only proof, as for the page (Q45); the pass carries the #59 link and is never kept (decision 061).
export function registerWebSessionPassRoutes(server: FastifyInstance, dependencies: WebSessionRouteDependencies): void {
  const limiter = createSlidingWindowLimiter(WEB_WALLET_PASSES_PER_SESSION, WEB_WALLET_PASS_WINDOW_MILLISECONDS);
  void server.register(async (scope) => {
    await scope.register(fastifyCookie);
    scope.setErrorHandler(handleWalletPassError);
    scope.get<PassRoute>('/v1/web/session/pass', { schema: { querystring: webWalletPassQuerySchema } }, (request, reply) => sendPass({ request, reply }, dependencies, limiter));
  });
}

async function sendPass({ request, reply }: PassExchange, dependencies: WebSessionRouteDependencies, limiter: SlidingWindowLimiter): Promise<FastifyReply> {
  void reply.header('cache-control', 'no-store');
  const walletPasses = requireWalletPasses(dependencies);
  const found = await findOwnWebSession(request, dependencies);
  if (found === null) {
    return reply.status(SESSION_NOT_FOUND_BODY.statusCode).send(SESSION_NOT_FOUND_BODY);
  }
  requirePassable(request, found);
  requireAllowed(limiter, found.token);
  const pass = walletPassOf(found.record, { webOrigin: walletPasses.webOrigin, token: found.token }, request.query.language);
  return reply.header('content-type', PKPASS).header('content-disposition', PASS_FILE).send(walletPasses.signer.sign(pass));
}

function requireWalletPasses({ walletPasses }: WebSessionRouteDependencies): WebWalletPasses {
  if (walletPasses === null) {
    throw new WalletPassRefusedError('WALLET_PASSES_UNAVAILABLE');
  }
  return walletPasses;
}

function requirePassable(request: FastifyRequest, { record }: OwnWebSession): void {
  if (!isEnteredOpenWebSession(record)) {
    throw new WalletPassRefusedError('SESSION_NOT_PASSABLE');
  }
  if (!isIPhoneRequest(request)) {
    throw new WalletPassRefusedError('DEVICE_NOT_SUPPORTED');
  }
}

// Counted by the token's hash: the token itself never sits in the limiter's memory.
function requireAllowed(limiter: SlidingWindowLimiter, token: string): void {
  if (!limiter.allow(hashSessionToken(token))) {
    throw new WalletPassRefusedError('TOO_MANY_PASSES');
  }
}
