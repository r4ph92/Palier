import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { configureServer } from './configureServer.ts';
import { acceptNoticeAs, authorizationFor, julie } from './fakeDriverRepository.ts';
import { JULIE_SESSION_ID } from './fakes/fakeCurrentParkingSessions.ts';
import type { StoredReportSpot } from './fakes/fakeSpotTakenReports.ts';

const OCCUPIED: StoredReportSpot = { state: 'OCCUPIED', needsCheck: false };
const FREED: StoredReportSpot = { state: 'AVAILABLE', needsCheck: false };
const LIMIT_BODY = { statusCode: 409, error: 'SPOT_REPORT_LIMIT', message: 'You have reached the report limit for this session.' };

describe('the spot-taken report cap under attack (story #129, QA)', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function julieThroughTheGate() {
    const configured = configureServer();
    server = configured.server;
    const { spotTakenReports, driverRepository } = configured;
    spotTakenReports.add(JULIE_SESSION_ID, { driverId: julie.id, state: 'ENTRY_CONFIRMED', assignedSpotNumber: 'A-1', parkedAisleCode: null });
    spotTakenReports.setSpot('A-1', OCCUPIED);
    await acceptNoticeAs(driverRepository, julie);
    const headers = await authorizationFor(driverRepository, julie);
    const report = (spotNumber: string) => server.inject({ method: 'POST', url: `/v1/entries/${JULIE_SESSION_ID}/spot-taken`, headers, payload: { spotNumber } });
    const assigned = () => spotTakenReports.sessionOf(JULIE_SESSION_ID)?.assignedSpotNumber ?? '';
    return { ...configured, report, assigned };
  }

  async function julieAfterTwoReports() {
    const rig = await julieThroughTheGate();
    await rig.report(rig.assigned());
    await rig.report(rig.assigned());
    return rig;
  }

  it('refuses the loser of two reports naming the same spot with SPOT_NOT_ASSIGNED, not the cap code (AC8 as written)', async () => {
    const { report, assigned, spotTakenReports } = await julieAfterTwoReports();
    const spot = assigned();

    const responses = await Promise.all([report(spot), report(spot)]);

    expect(responses.map((response) => response.statusCode)).toEqual([200, 409]);
    expect(responses[1]?.json()).toMatchObject({ error: 'SPOT_NOT_ASSIGNED' });
    expect(spotTakenReports.sessionOf(JULIE_SESSION_ID)?.reportedSpotNumbers).toHaveLength(3);
  });

  it('refuses with the cap code a report sent together that names the spot the first one assigns (AC8 variant)', async () => {
    const { report, assigned, spotTakenReports } = await julieAfterTwoReports();
    const spot = assigned();

    const responses = await Promise.all([report(spot), report('A-4')]);

    expect(responses[0]?.statusCode).toBe(200);
    expect(responses[0]?.json()).toMatchObject({ spot: { number: 'A-4' } });
    expect(responses[1]?.json()).toEqual(LIMIT_BODY);
    expect(spotTakenReports.sessionOf(JULIE_SESSION_ID)?.reportedSpotNumbers).toHaveLength(3);
  });

  it('never hands Julie back a spot she reported earlier, even once its car left and it is free again (AC2 count = accepted reports)', async () => {
    const { report, assigned, spotTakenReports } = await julieThroughTheGate();
    await report('A-1');
    spotTakenReports.setSpot('A-1', FREED);

    const second = await report(assigned());

    expect(second.statusCode).toBe(200);
    expect(second.json()).not.toMatchObject({ spot: { number: 'A-1' } });
  });

  it('accepts no fourth report once a reported spot came free again and Julie was sent back there', async () => {
    const { report, assigned, spotTakenReports } = await julieThroughTheGate();
    await report('A-1');
    spotTakenReports.setSpot('A-1', FREED);
    await report(assigned());
    await report(assigned());

    const fourth = await report(assigned());

    expect(fourth.json()).toEqual(LIMIT_BODY);
    expect(spotTakenReports.spotOf(assigned())?.state).not.toBe('OCCUPIED_UNKNOWN');
  });
});
