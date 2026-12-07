import type { FastifyRequest } from 'fastify';
import type { Clock } from '../../domain/time/Clock.ts';
import { findWebSession } from '../../domain/webEntries/findWebSession.ts';
import type { WebSessionFinder, WebSessionRecord } from '../../domain/webEntries/WebSessionFinder.ts';
import { readWebSessionToken } from './webSessionCookie.ts';

export interface OwnWebSession {
  readonly record: WebSessionRecord;
  readonly token: string;
}

interface OwnSessionSources {
  readonly sessions: WebSessionFinder;
  readonly clock: Clock;
}

// The session this browser's cookie proves, with the token itself for the link a text or a pass carries (#59, #60).
export async function findOwnWebSession(request: FastifyRequest, { sessions, clock }: OwnSessionSources): Promise<OwnWebSession | null> {
  const token = readWebSessionToken(request);
  const record = await findWebSession(sessions, { token, now: clock() });
  return record === null || token === undefined ? null : { record, token };
}
