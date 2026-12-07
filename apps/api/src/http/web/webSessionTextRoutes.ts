import fastifyCookie from '@fastify/cookie';
import type { WebTextLinkRequest } from '@palier/shared-types';
import type { FastifyBaseLogger, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { northAmericanPhoneNumber } from '../../domain/messages/northAmericanPhoneNumber.ts';
import type { TextMessage, TextMessageSender } from '../../domain/messages/TextMessageSender.ts';
import { hashSessionToken } from '../../domain/sessions/sessionTokens.ts';
import { findWebSession, isTextableWebSession } from '../../domain/webEntries/findWebSession.ts';
import { sessionLinkText } from '../../domain/webEntries/sessionLinkText.ts';
import type { WebSessionMessaging } from '../../domain/webEntries/WebSessionMessaging.ts';
import type { WebSessionRecord } from '../../domain/webEntries/WebSessionFinder.ts';
import { WebTextLinkRefusedError } from '../../domain/webEntries/WebTextLinkRefusedError.ts';
import {
  WEB_TEXT_ADDRESS_WINDOW_MILLISECONDS,
  WEB_TEXT_SESSION_WINDOW_MILLISECONDS,
  WEB_TEXTS_PER_ADDRESS,
  WEB_TEXTS_PER_SESSION,
} from '../../domain/webEntries/webEntryLimits.ts';
import { webTextLinkRequestSchema } from '../schemas/webSessionLinkSchemas.ts';
import { SESSION_NOT_FOUND_BODY } from '../sessionNotFound.ts';
import { createSlidingWindowLimiter, type SlidingWindowLimiter } from '../slidingWindowLimiter.ts';
import { handleWebTextLinkError } from './handleWebTextLinkError.ts';
import { readWebSessionToken } from './webSessionCookie.ts';
import type { WebSessionRouteDependencies } from './webSessionRoutes.ts';

const ACCEPTED = 202;

interface TextLinkRoute {
  readonly Body: WebTextLinkRequest;
}

interface TextLimiters {
  readonly perSession: SlidingWindowLimiter;
  readonly perAddress: SlidingWindowLimiter;
}

interface FoundSession {
  readonly record: WebSessionRecord;
  readonly token: string;
}

// Sent once the answer has left: the provider's delay or failure never holds the page, and the answer says nothing of it.
type PendingTexts = WeakMap<FastifyRequest, () => Promise<void>>;

// #59: the visitor's cookie proves the session; the number is used for this one text and kept nowhere (decision 060).
export function registerWebSessionTextRoutes(server: FastifyInstance, dependencies: WebSessionRouteDependencies): void {
  const limiters: TextLimiters = {
    perSession: createSlidingWindowLimiter(WEB_TEXTS_PER_SESSION, WEB_TEXT_SESSION_WINDOW_MILLISECONDS),
    perAddress: createSlidingWindowLimiter(WEB_TEXTS_PER_ADDRESS, WEB_TEXT_ADDRESS_WINDOW_MILLISECONDS),
  };
  const pendingTexts: PendingTexts = new WeakMap();
  void server.register(async (scope) => {
    await scope.register(fastifyCookie);
    scope.setErrorHandler(handleWebTextLinkError);
    scope.post<TextLinkRoute>(
      '/v1/web/session/link-text',
      { schema: { body: webTextLinkRequestSchema }, onResponse: async (request) => pendingTexts.get(request)?.() },
      (request, reply) => textLink({ request, reply, pendingTexts }, dependencies, limiters),
    );
  });
}

interface TextLinkExchange {
  readonly request: FastifyRequest<TextLinkRoute>;
  readonly reply: FastifyReply;
  readonly pendingTexts: PendingTexts;
}

async function textLink({ request, reply, pendingTexts }: TextLinkExchange, dependencies: WebSessionRouteDependencies, limiters: TextLimiters): Promise<FastifyReply> {
  const messaging = requireMessaging(dependencies);
  const found = await findOwnSession(request, dependencies);
  if (found === null) {
    return reply.status(SESSION_NOT_FOUND_BODY.statusCode).send(SESSION_NOT_FOUND_BODY);
  }
  requireTextable(found.record);
  const to = requirePhoneNumber(request.body.phone);
  requireAllowed(limiters, { sessionKey: hashSessionToken(found.token), address: request.ip });
  const text: TextMessage = { to, body: sessionLinkText(found.record, { webOrigin: messaging.webOrigin, token: found.token }, request.body.language) };
  pendingTexts.set(request, () => deliver(text, { sender: messaging.texts, sessionId: found.record.sessionId, log: request.log }));
  return reply.status(ACCEPTED).send();
}

function requireMessaging({ messaging }: WebSessionRouteDependencies): WebSessionMessaging {
  if (messaging === null) {
    throw new WebTextLinkRefusedError('TEXTS_UNAVAILABLE');
  }
  return messaging;
}

async function findOwnSession(request: FastifyRequest, { sessions, clock }: WebSessionRouteDependencies): Promise<FoundSession | null> {
  const token = readWebSessionToken(request);
  const record = await findWebSession(sessions, { token, now: clock() });
  return record === null || token === undefined ? null : { record, token };
}

function requireTextable(record: WebSessionRecord): void {
  if (!isTextableWebSession(record)) {
    throw new WebTextLinkRefusedError('SESSION_NOT_TEXTABLE');
  }
}

function requirePhoneNumber(rawNumber: string): string {
  const number = northAmericanPhoneNumber(rawNumber);
  if (number === null) {
    throw new WebTextLinkRefusedError('INVALID_PHONE');
  }
  return number;
}

interface TextKeys {
  readonly sessionKey: string;
  readonly address: string;
}

// Counted by the token's hash, never by the number, which Palier does not keep even in memory.
function requireAllowed({ perSession, perAddress }: TextLimiters, { sessionKey, address }: TextKeys): void {
  if (!perSession.allow(sessionKey)) {
    throw new WebTextLinkRefusedError('TOO_MANY_TEXTS');
  }
  if (!perAddress.allow(address)) {
    perSession.refund(sessionKey);
    throw new WebTextLinkRefusedError('TOO_MANY_TEXTS');
  }
}

interface Delivery {
  readonly sender: TextMessageSender;
  readonly sessionId: string;
  readonly log: FastifyBaseLogger;
}

// Only the session id and the channel reach the log: a provider's error may quote the number, so it is never logged.
async function deliver(text: TextMessage, { sender, sessionId, log }: Delivery): Promise<void> {
  try {
    await sender.send(text);
    log.info({ sessionId, channel: 'text' }, 'session link sent');
  } catch {
    log.warn({ sessionId, channel: 'text' }, 'session link not sent');
  }
}
