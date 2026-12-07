import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { gateQrLink } from '../../src/domain/entries/gateToken.ts';
import { PARKED_ANSWER_LIMIT, PARKED_ATTEMPT_WINDOW_MILLISECONDS, PARKED_SIGNAL_LIMIT, SPOT_REPORT_ATTEMPT_LIMIT } from '../../src/domain/parkingSessions/parkedAttemptLimits.ts';
import { PARKING_DEMO_ID } from '../../src/seed/fixtures/parkingDemo.ts';
import { configureServer } from './configureServer.ts';
import { acceptNoticeAs, authorizationFor, julie, marc } from './fakeDriverRepository.ts';
import { ACCEPTED_DEMO_TARIFF, ENTREE_DEMO_SECRET, entreeDemoGate, fakeSessionId } from './fakes/entryFakes.ts';
import { JULIE_SESSION_ID } from './fakes/fakeCurrentParkingSessions.ts';
import { readyDriver } from './fakes/readyDriver.ts';
import { julieSessionIn } from './parkedAnswerRig.ts';

const LINE = 'driver reached a request limit';
const WINDOW_MILLISECONDS = 10 * 60 * 1000;
const entreeDemoQr = gateQrLink(entreeDemoGate.id, ENTREE_DEMO_SECRET);

describe('the Retry-After and the log line of the per-driver limits (story #228)', () => {
  let server: FastifyInstance;
  let lines: string[];

  beforeEach(() => {
    lines = [];
  });

  afterEach(() => server.close());

  const limitLines = () => lines.filter((line) => line.includes(LINE)).map((line) => JSON.parse(line) as Record<string, unknown>);

  async function start(drivers = [julie, marc]) {
    const configured = configureServer({ testSignInEnabled: true, drivers, logStream: { write: (line) => void lines.push(line) } });
    server = configured.server;
    return configured;
  }

  async function startWithJulieReady() {
    const configured = await start();
    const headers = await readyDriver(configured.driverRepository, configured.vehicleRepository);
    const enter = () => server.inject({ method: 'POST', url: '/v1/entries', headers, payload: { qrContent: entreeDemoQr, tariff: ACCEPTED_DEMO_TARIFF } });
    const quote = () => server.inject({ method: 'POST', url: '/v1/entries/quote', headers, payload: { qrContent: entreeDemoQr } });
    return { ...configured, headers, enter, quote };
  }

  async function sixthEntryRefused() {
    const rig = await startWithJulieReady();
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await rig.enter();
      rig.entries.sessions.cancelIfCreated(fakeSessionId(attempt));
    }
    return { ...rig, refused: await rig.enter() };
  }

  it('answers the sixth entry with Retry-After 600 and writes one line with Julie id and the limit only', async () => {
    const { refused } = await sixthEntryRefused();

    expect(refused.statusCode).toBe(429);
    expect(refused.json()).toMatchObject({ error: 'TOO_MANY_ENTRIES' });
    expect(refused.headers['retry-after']).toBe('600');
    expect(limitLines()).toEqual([expect.objectContaining({ level: 40, msg: LINE, driverId: julie.id, limit: 'entries' })]);
    const written = lines.filter((line) => line.includes(LINE)).join('');
    for (const secret of ['ABC 123', 'ABC123', entreeDemoQr, 'tremblay', 'cus_Julie', 'pm_Julie']) {
      expect(written.toLowerCase()).not.toContain(secret.toLowerCase());
    }
  });

  it('writes no new line for the second and third refusals', async () => {
    const { enter } = await sixthEntryRefused();

    await enter();
    await enter();

    expect(limitLines()).toHaveLength(1);
  });

  it('writes a new line once the window has passed and she reaches the limit again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { enter, entries } = await sixthEntryRefused();
      vi.setSystemTime(Date.now() + WINDOW_MILLISECONDS);
      for (let attempt = 6; attempt <= 10; attempt += 1) {
        await enter();
        entries.sessions.cancelIfCreated(fakeSessionId(attempt));
      }

      await enter();

      expect(limitLines()).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('lets her wait the Retry-After seconds and enter again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { enter, refused } = await sixthEntryRefused();
      vi.setSystemTime(Date.now() + Number(refused.headers['retry-after']) * 1000);

      expect((await enter()).statusCode).not.toBe(429);
    } finally {
      vi.useRealTimers();
    }
  });

  it('answers the sixth tariff preview with Retry-After 600 and its own limit name', async () => {
    const { quote } = await startWithJulieReady();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await quote()).statusCode).toBe(200);
    }

    const refused = await quote();

    expect(refused.statusCode).toBe(429);
    expect(refused.headers['retry-after']).toBe('600');
    expect(limitLines()).toEqual([expect.objectContaining({ driverId: julie.id, limit: 'entry-quotes' })]);
  });

  it('answers the 11th parked answer with Retry-After 600 and logs parked-answers', async () => {
    const { parkedAnswers, driverRepository } = await start();
    parkedAnswers.add(JULIE_SESSION_ID, julieSessionIn('PARKED_UNCONFIRMED'));
    await acceptNoticeAs(driverRepository, julie);
    const headers = await authorizationFor(driverRepository, julie);
    const answer = () => server.inject({ method: 'POST', url: `/v1/entries/${JULIE_SESSION_ID}/spot`, headers, payload: { spotNumber: 'Z-99' } });
    for (let attempt = 0; attempt < PARKED_ANSWER_LIMIT; attempt += 1) {
      await answer();
    }

    const refused = await answer();
    await answer();

    expect(refused.statusCode).toBe(429);
    expect(refused.headers['retry-after']).toBe(String(PARKED_ATTEMPT_WINDOW_MILLISECONDS / 1000));
    expect(limitLines()).toEqual([expect.objectContaining({ driverId: julie.id, limit: 'parked-answers' })]);
  });

  it('answers the 21st walking signal with Retry-After 600 and logs parked-signals', async () => {
    const { parkedPresumptions, driverRepository } = await start();
    parkedPresumptions.add(JULIE_SESSION_ID, { driverId: julie.id, state: 'ENTRY_CONFIRMED', entryConfirmedAt: new Date(), parkedAt: null });
    await acceptNoticeAs(driverRepository, julie);
    const headers = await authorizationFor(driverRepository, julie);
    const walk = () => server.inject({ method: 'POST', url: `/v1/entries/${JULIE_SESSION_ID}/parked`, headers, payload: { detectedAt: new Date().toISOString() } });
    for (let signal = 0; signal < PARKED_SIGNAL_LIMIT; signal += 1) {
      await walk();
    }

    const refused = await walk();

    expect(refused.statusCode).toBe(429);
    expect(refused.headers['retry-after']).toBe('600');
    expect(limitLines()).toEqual([expect.objectContaining({ driverId: julie.id, limit: 'parked-signals' })]);
  });

  // #99 runs the blank-number check before the limit: a blank report is neither counted nor logged.
  it('logs spot-reports once for the 11th report, and blank numbers before it count nothing (#99)', async () => {
    const { spotTakenReports, driverRepository } = await start();
    spotTakenReports.add(JULIE_SESSION_ID, { driverId: julie.id, state: 'ENTRY_CONFIRMED', assignedSpotNumber: 'A-1', parkedAisleCode: null });
    spotTakenReports.setSpot('A-1', { state: 'OCCUPIED', needsCheck: false });
    await acceptNoticeAs(driverRepository, julie);
    const headers = await authorizationFor(driverRepository, julie);
    const report = (spotNumber: string) => server.inject({ method: 'POST', url: `/v1/entries/${JULIE_SESSION_ID}/spot-taken`, headers, payload: { spotNumber } });
    const blanks = [];
    for (let attempt = 0; attempt < SPOT_REPORT_ATTEMPT_LIMIT + 3; attempt += 1) {
      blanks.push((await report(' - ')).statusCode);
    }
    const counted = [];
    for (let attempt = 0; attempt < SPOT_REPORT_ATTEMPT_LIMIT; attempt += 1) {
      counted.push((await report('A-1')).statusCode);
    }

    const refused = await report('A-1');
    await report('A-1');

    expect(new Set(blanks)).toEqual(new Set([400]));
    expect(counted).not.toContain(429);
    expect(refused.statusCode).toBe(429);
    expect(refused.headers['retry-after']).toBe('600');
    expect(limitLines()).toEqual([expect.objectContaining({ driverId: julie.id, limit: 'spot-reports' })]);
  });

  it('logs one line per limit for Marc: hold-attempts, then parked-answers', async () => {
    const { spotHolds, parkedAnswers, driverRepository, vehicleRepository } = await start();
    const headers = await readyDriver(driverRepository, vehicleRepository, marc);
    spotHolds.refusal = 'NO_SUITABLE_SPOT';
    const hold = () => server.inject({ method: 'POST', url: `/v1/lots/${PARKING_DEMO_ID}/holds`, headers });
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await hold();
    }
    const refusedHold = await hold();
    parkedAnswers.add(JULIE_SESSION_ID, { ...julieSessionIn('PARKED_UNCONFIRMED'), driverId: marc.id });
    const answer = () => server.inject({ method: 'POST', url: `/v1/entries/${JULIE_SESSION_ID}/spot`, headers, payload: { spotNumber: 'Z-99' } });
    for (let attempt = 0; attempt < PARKED_ANSWER_LIMIT; attempt += 1) {
      await answer();
    }
    await answer();
    await hold();

    expect(refusedHold.headers['retry-after']).toBe('600');
    expect(limitLines().map((line) => [line.driverId, line.limit])).toEqual([
      [marc.id, 'hold-attempts'],
      [marc.id, 'parked-answers'],
    ]);
  });

  it('logs hold-bursts once for the 21st request in a minute', async () => {
    const { driverRepository, vehicleRepository } = await start();
    const headers = await readyDriver(driverRepository, vehicleRepository);
    const hold = () => server.inject({ method: 'POST', url: `/v1/lots/${PARKING_DEMO_ID}/holds`, headers });
    await hold();
    for (let attempt = 0; attempt < 19; attempt += 1) {
      await hold();
    }

    const refused = await hold();
    await hold();

    expect(refused.statusCode).toBe(429);
    expect(limitLines()).toEqual([expect.objectContaining({ driverId: julie.id, limit: 'hold-bursts' })]);
  });

  it('adds no Retry-After and no line in Julie ordinary use', async () => {
    const { headers, enter, quote, parkedAnswers } = await startWithJulieReady();
    parkedAnswers.add(JULIE_SESSION_ID, julieSessionIn('PARKED_UNCONFIRMED'));
    const hold = await server.inject({ method: 'POST', url: `/v1/lots/${PARKING_DEMO_ID}/holds`, headers });
    const answer = await server.inject({ method: 'POST', url: `/v1/entries/${JULIE_SESSION_ID}/spot`, headers, payload: { spotNumber: 'B-3' } });

    const responses = [await quote(), await enter(), hold, answer];

    expect(responses.map((response) => response.headers['retry-after'])).toEqual([undefined, undefined, undefined, undefined]);
    expect(limitLines()).toEqual([]);
  });
});
