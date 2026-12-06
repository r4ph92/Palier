import type { EntrySessionState } from '@palier/shared-types';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { PARKED_ATTEMPT_WINDOW_MILLISECONDS, SPOT_REPORT_ATTEMPT_LIMIT } from '../../src/domain/parkingSessions/parkedAttemptLimits.ts';
import { configureServer } from './configureServer.ts';
import { acceptNoticeAs, authorizationFor, julie, marc } from './fakeDriverRepository.ts';
import { JULIE_SESSION_ID } from './fakes/fakeCurrentParkingSessions.ts';

const TOO_MANY_BODY = { statusCode: 429, error: 'TOO_MANY_SPOT_REPORTS', message: 'Too many attempts. Try again in a few minutes.' };
const MARC_SESSION_ID = '00000000-0000-4000-8000-00000000AB02';

function sessionOf(driverId: string, state: EntrySessionState = 'ENTRY_CONFIRMED') {
  return { driverId, state, assignedSpotNumber: 'A-1', parkedAisleCode: null };
}

describe('the spot-taken report burst limit (story #226)', () => {
  let server: FastifyInstance;

  afterEach(async () => {
    vi.useRealTimers();
    await server.close();
  });

  async function rig(marcConsented = true) {
    const configured = configureServer();
    server = configured.server;
    const { spotTakenReports, driverRepository } = configured;
    spotTakenReports.add(JULIE_SESSION_ID, sessionOf(julie.id));
    spotTakenReports.add(MARC_SESSION_ID, sessionOf(marc.id));
    spotTakenReports.setSpot('A-1', { state: 'OCCUPIED', needsCheck: false });
    await acceptNoticeAs(driverRepository, julie);
    if (marcConsented) {
      await acceptNoticeAs(driverRepository, marc);
    }
    const julieHeaders = await authorizationFor(driverRepository, julie);
    const marcHeaders = await authorizationFor(driverRepository, marc);
    const send = (spotNumber: unknown, headers: Record<string, string> = julieHeaders, sessionId = JULIE_SESSION_ID) =>
      server.inject({ method: 'POST', url: `/v1/entries/${sessionId}/spot-taken`, headers, payload: { spotNumber } });
    return { ...configured, send, julieHeaders, marcHeaders };
  }

  // Julie's session accepts 3 reports, so the rest are refused in 409: they all count.
  async function julieAtTheLimit() {
    const rigged = await rig();
    for (let attempt = 0; attempt < SPOT_REPORT_ATTEMPT_LIMIT; attempt += 1) {
      await rigged.send('A-1');
    }
    return rigged;
  }

  it('refuses the 11th report with 429 TOO_MANY_SPOT_REPORTS and Retry-After, and writes nothing', async () => {
    const { send, spotTakenReports } = await julieAtTheLimit();
    const writesBefore = spotTakenReports.writes;
    const spotBefore = spotTakenReports.sessionOf(JULIE_SESSION_ID);
    const spotsBefore = { a1: spotTakenReports.spotOf('A-1'), a3: spotTakenReports.spotOf('A-3') };

    const response = await send('A-2');

    expect(response.statusCode).toBe(429);
    expect(response.json()).toEqual(TOO_MANY_BODY);
    expect(response.headers['retry-after']).toBe(String(PARKED_ATTEMPT_WINDOW_MILLISECONDS / 1000));
    expect(spotTakenReports.writes).toBe(writesBefore);
    expect(spotTakenReports.sessionOf(JULIE_SESSION_ID)).toEqual(spotBefore);
    expect(spotTakenReports.spotOf('A-1')).toEqual(spotsBefore.a1);
    expect(spotTakenReports.spotOf('A-3')).toEqual(spotsBefore.a3);
  });

  it('does not reach the repository, so no lot lock is asked for, once the limit is used', async () => {
    const { send, spotTakenReports } = await julieAtTheLimit();
    const report = vi.spyOn(spotTakenReports, 'report');

    await send('A-1');

    expect(report).not.toHaveBeenCalled();
  });

  it('lets at most 10 of 30 parallel reports through and marks at most 3 spots', async () => {
    const { send, spotTakenReports } = await rig();

    const responses = await Promise.all(Array.from({ length: 30 }, () => send('A-1')));

    expect(responses.filter((response) => response.statusCode !== 429)).toHaveLength(SPOT_REPORT_ATTEMPT_LIMIT);
    const flagged = ['A-1', 'A-2', 'A-3', 'A-4', 'A-5'].filter((number) => spotTakenReports.spotOf(number)?.needsCheck === true);
    expect(flagged.length).toBeLessThanOrEqual(3);
  });

  it('counts each driver separately: Marc is still served after Julie is refused', async () => {
    const { send, marcHeaders } = await julieAtTheLimit();
    expect((await send('A-1')).statusCode).toBe(429);

    const response = await send('A-1', marcHeaders, MARC_SESSION_ID);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ outcome: 'reassigned' });
  });

  it("counts Marc's tries on Julie's session for Marc and leaves Julie her reports", async () => {
    const { send, marcHeaders, julieHeaders } = await rig();
    for (let attempt = 0; attempt < SPOT_REPORT_ATTEMPT_LIMIT; attempt += 1) {
      expect((await send('A-1', marcHeaders)).statusCode).toBe(404);
    }

    expect((await send('A-1', marcHeaders)).statusCode).toBe(429);
    expect((await send('A-1', julieHeaders)).statusCode).toBe(200);
  });

  it('does not count a report refused with 401, 403 or 400', async () => {
    const { send, marcHeaders: unconsented } = await rig(false);
    for (let attempt = 0; attempt < SPOT_REPORT_ATTEMPT_LIMIT; attempt += 1) {
      expect((await send('A-1', {})).statusCode).toBe(401);
      expect((await send('A-1', unconsented)).statusCode).toBe(403);
      expect((await send(' - ')).statusCode).toBe(400);
      expect((await send('')).statusCode).toBe(400);
    }

    expect((await send('A-1')).statusCode).toBe(200);
  });

  it('accepts reports again once the window since the first one has passed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { send } = await julieAtTheLimit();
    expect((await send('A-1')).statusCode).toBe(429);

    vi.setSystemTime(Date.now() + PARKED_ATTEMPT_WINDOW_MILLISECONDS);

    expect((await send('A-1')).statusCode).not.toBe(429);
  });
});
