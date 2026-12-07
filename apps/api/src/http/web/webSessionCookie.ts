import type { FastifyReply, FastifyRequest } from 'fastify';
import { WEB_SESSION_LIFETIME_DAYS } from '../../domain/webEntries/webEntryLimits.ts';

const WEB_SESSION_COOKIE = 'palier_web_session';
const WEB_SESSION_COOKIE_PATH = '/v1/web';
// Q45: the cookie is one of the three places the visitor's proof is kept, for 30 days.
const WEB_SESSION_MAX_AGE_SECONDS = WEB_SESSION_LIFETIME_DAYS * 24 * 60 * 60;

// HttpOnly keeps the token away from page scripts; Lax still sends it when the exit QR opens the page from the camera (#56, #57).
export function setWebSessionCookie(reply: FastifyReply, token: string, secure: boolean): void {
  void reply.setCookie(WEB_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: WEB_SESSION_COOKIE_PATH,
    secure,
    maxAge: WEB_SESSION_MAX_AGE_SECONDS,
  });
}

// Only routes under /v1/web receive it, and only in a scope that registered @fastify/cookie.
export function readWebSessionToken(request: FastifyRequest): string | undefined {
  return request.cookies[WEB_SESSION_COOKIE];
}
