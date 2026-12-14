import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { StoredLevelMap } from '../../src/domain/lots/lotMapOf.ts';
import { cegepSorelTracyLevels, cegepSorelTracySpots } from '../../src/seed/fixtures/cegepSorelTracy.ts';
import { configureServer } from './configureServer.ts';
import { acceptNoticeAs, authorizationFor, julie } from './fakeDriverRepository.ts';
import { julieAtParkingDemo } from './fakes/fakeCurrentParkingSessions.ts';

const STATES = ['OCCUPIED', 'AVAILABLE', 'AVAILABLE'] as const;

// Level EXT of the Cégep as the seed draws it, its first three spots read in order: A-1 taken, A-2 and A-3 free.
const CEGEP_EXT_MAP: StoredLevelMap = {
  driveNetwork: cegepSorelTracyLevels[0]?.driveNetwork,
  spots: cegepSorelTracySpots.slice(0, 3).map(({ number, mapCorners }, index) => ({ number, aisleCode: 'A', state: STATES[index] ?? 'AVAILABLE', mapCorners })),
};

describe('GET /v1/me/session GPS map of an outdoor lot (decision 064)', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function readJulieSessionOn(levelMap: StoredLevelMap) {
    const configured = configureServer({ testSignInEnabled: true });
    server = configured.server;
    const warn = vi.fn();
    server.addHook('onRequest', async (request) => {
      request.log.warn = warn;
    });
    const session = { ...julieAtParkingDemo(), lotName: 'Cégep de Sorel-Tracy', beaconMajor: null, spot: { number: 'A-3', levelCode: 'EXT', aisleCode: 'A' }, levelMap };
    configured.parkingSessions.add(julie.id, session);
    await acceptNoticeAs(configured.driverRepository, julie);
    const headers = await authorizationFor(configured.driverRepository, julie);
    const response = await server.inject({ method: 'GET', url: '/v1/me/session', headers });
    return { body: response.json(), warn };
  }

  it('gives Julie at A-3 the lanes of level EXT and its spots, taken A-1 and free A-2 and A-3', async () => {
    const { body, warn } = await readJulieSessionOn(CEGEP_EXT_MAP);

    expect(body.session.lotMap).toEqual({
      spots: [
        { number: 'A-1', aisleCode: 'A', corners: cegepSorelTracySpots[0]?.mapCorners, isFree: false },
        { number: 'A-2', aisleCode: 'A', corners: cegepSorelTracySpots[1]?.mapCorners, isFree: true },
        { number: 'A-3', aisleCode: 'A', corners: cegepSorelTracySpots[2]?.mapCorners, isFree: true },
      ],
      lanes: cegepSorelTracyLevels[0]?.driveNetwork,
    });
    expect(body.session.beaconMajor).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('serves no map for an indoor level, Parking Démo’s P1', async () => {
    const configured = await readJulieSessionOn({ driveNetwork: null, spots: [] });

    expect(configured.body.session.lotMap).toBeNull();
  });

  it('still serves the session without a map when the network is malformed, with one warning naming the level', async () => {
    const { body, warn } = await readJulieSessionOn({ ...CEGEP_EXT_MAP, driveNetwork: { points: [], segments: [], entrancePoint: 0 } });

    expect(body.session).toMatchObject({ spot: { number: 'A-3' }, lotMap: null });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.objectContaining({ levelCode: 'EXT' }), expect.any(String));
  });

  it('leaves a spot with malformed corners off the map, with one warning naming it', async () => {
    const spots = CEGEP_EXT_MAP.spots.map((spot) => (spot.number === 'A-1' ? { ...spot, mapCorners: [{ latitude: 'north' }] } : spot));

    const { body, warn } = await readJulieSessionOn({ ...CEGEP_EXT_MAP, spots });

    expect(body.session.lotMap.spots.map(({ number }: { number: string }) => number)).toEqual(['A-2', 'A-3']);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.objectContaining({ levelCode: 'EXT', spotNumber: 'A-1' }), expect.any(String));
  });
});
