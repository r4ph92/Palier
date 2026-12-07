import { afterEach, describe, expect, it } from 'vitest';
import type { DashboardLotMap, DashboardMapAisle } from '@palier/shared-types';
import type { FastifyInstance } from 'fastify';
import { GARAGE_ROY_ID } from '../../src/seed/fixtures/garageRoy.ts';
import { PARKING_DEMO_ID } from '../../src/seed/fixtures/parkingDemo.ts';
import { pierre, sophie } from './fakes/dashboardFixtures.ts';
import { dashboardCookieFor, startDashboardServer, writeHeader } from './fakes/dashboardServer.ts';
import type { FakeLotMapRepository } from './fakes/fakeLotMapRepository.ts';
import { lotMapRoutesOf, type AisleRoute, type Cookies, type LevelRoute, type LotMapRoutes } from './fakes/lotMapRoutes.ts';

const LOT_NOT_FOUND = { statusCode: 404, error: 'LOT_NOT_FOUND', message: 'No such lot.' };
const aisleA1 = { code: 'A1', rectangle: { x: 0, y: 0, width: 120, height: 40 } };

describe('renaming a level and editing an aisle of Parking Démo', () => {
  let server: FastifyInstance;
  let maps: FakeLotMapRepository;
  let routes: LotMapRoutes;

  afterEach(() => server.close());

  async function signIn(user: typeof sophie): Promise<Cookies> {
    ({ server, lotMaps: maps } = startDashboardServer());
    routes = lotMapRoutesOf(server);
    return dashboardCookieFor(server, user);
  }

  async function parkingDemoMap(cookies: Cookies): Promise<DashboardLotMap> {
    return (await routes.readMap(cookies, PARKING_DEMO_ID)).json<DashboardLotMap>();
  }

  function aisleOf(map: DashboardLotMap, code: string): DashboardMapAisle | undefined {
    return map.levels.flatMap(({ aisles }) => aisles).find((aisle) => aisle.code === code);
  }

  function routeOf(map: DashboardLotMap, code: string): AisleRoute {
    return { lotId: PARKING_DEMO_ID, aisleId: aisleOf(map, code)?.id ?? '' };
  }

  function demoLevel(levelId: string): LevelRoute {
    return { lotId: PARKING_DEMO_ID, levelId };
  }

  function p1Of(map: DashboardLotMap): string {
    return map.levels[0]?.id ?? '';
  }

  describe('a level', () => {
    it('renames P1 to N1 while its aisles keep their minors and their rectangles', async () => {
      const cookies = await signIn(sophie);
      const before = await parkingDemoMap(cookies);

      const renamed = await routes.renameLevel(cookies, demoLevel(p1Of(before)), 'N1');

      expect(renamed.statusCode).toBe(200);
      const [level] = renamed.json<DashboardLotMap>().levels;
      expect(level?.code).toBe('N1');
      expect(level?.id).toBe(p1Of(before));
      expect(level?.aisles).toEqual(before.levels[0]?.aisles);
      expect(level?.aisles.map(({ code, beaconMinor }) => [code, beaconMinor])).toEqual([['A', 1], ['B', 2], ['Sortie', 0]]);
    });

    it('refuses renaming P2 to P1, which the lot already has, and P2 keeps its code', async () => {
      const cookies = await signIn(sophie);
      await addParkingDemoLevel(cookies, 'P2');
      const p2 = (await parkingDemoMap(cookies)).levels.find(({ code }) => code === 'P2')?.id ?? '';

      const refused = await routes.renameLevel(cookies, demoLevel(p2), 'P1');

      expect(refused.json()).toMatchObject({ statusCode: 409, error: 'LEVEL_CODE_TAKEN' });
      expect((await parkingDemoMap(cookies)).levels.map(({ code }) => code)).toEqual(['P1', 'P2']);
    });

    it('keeps the code when the rename changes nothing, and refuses an empty code', async () => {
      const cookies = await signIn(sophie);
      const p1 = p1Of(await parkingDemoMap(cookies));

      expect((await routes.renameLevel(cookies, demoLevel(p1), ' P1 ')).statusCode).toBe(200);
      expect((await routes.renameLevel(cookies, demoLevel(p1), '  ')).json()).toMatchObject({ statusCode: 400, error: 'LEVEL_CODE_INVALID' });
      expect((await routes.renameLevel(cookies, demoLevel(p1), 'Р1')).json()).toMatchObject({ statusCode: 400, error: 'LEVEL_CODE_INVALID' });
    });
  });

  describe('an aisle', () => {
    it('renames A to A1 and redraws it at 120 by 40, keeping minor 1', async () => {
      const cookies = await signIn(sophie);
      const before = await parkingDemoMap(cookies);

      const edited = await routes.editAisle(cookies, routeOf(before, 'A'), aisleA1);

      expect(edited.statusCode).toBe(200);
      expect(aisleOf(edited.json<DashboardLotMap>(), 'A1')).toMatchObject({ id: aisleOf(before, 'A')?.id, beaconMinor: 1, rectangle: aisleA1.rectangle });
    });

    it('refuses renaming A to B, which the level already has, and A keeps its code', async () => {
      const cookies = await signIn(sophie);
      const before = await parkingDemoMap(cookies);

      const refused = await routes.editAisle(cookies, routeOf(before, 'A'), { ...aisleA1, code: 'B' });

      expect(refused.json()).toMatchObject({ statusCode: 409, error: 'AISLE_CODE_TAKEN' });
      expect(await parkingDemoMap(cookies)).toEqual(before);
    });

    it.each([
      ['Sortie', { ...aisleA1, code: 'Sortie' }, 'AISLE_CODE_RESERVED'],
      ['an empty code', { ...aisleA1, code: ' ' }, 'AISLE_CODE_INVALID'],
      ['a Cyrillic code', { ...aisleA1, code: 'А' }, 'AISLE_CODE_INVALID'],
      ['a width of 0', { ...aisleA1, rectangle: { ...aisleA1.rectangle, width: 0 } }, 'AISLE_RECTANGLE_INVALID'],
    ])('refuses %s as a new aisle would, and changes nothing', async (_case, payload, error) => {
      const cookies = await signIn(sophie);
      const before = await parkingDemoMap(cookies);

      expect((await routes.editAisle(cookies, routeOf(before, 'A'), payload)).json()).toMatchObject({ statusCode: 400, error });
      expect(await parkingDemoMap(cookies)).toEqual(before);
    });

    it('refuses a body without its rectangle, or with a beacon minor, before anything is read', async () => {
      const cookies = await signIn(sophie);
      const before = await parkingDemoMap(cookies);

      expect((await routes.editAisle(cookies, routeOf(before, 'A'), { code: 'A1' })).statusCode).toBe(400);
      expect((await routes.editAisle(cookies, routeOf(before, 'A'), { ...aisleA1, beaconMinor: 7 })).statusCode).toBe(400);
      expect(await parkingDemoMap(cookies)).toEqual(before);
    });

    it('refuses a rename or a redraw of the exit lane as not found, and the exit lane is unchanged', async () => {
      const cookies = await signIn(sophie);
      const before = await parkingDemoMap(cookies);

      const refused = await routes.editAisle(cookies, routeOf(before, 'Sortie'), { code: 'Out', rectangle: aisleA1.rectangle });

      expect(refused.json()).toMatchObject({ statusCode: 404, error: 'AISLE_NOT_FOUND' });
      expect(await parkingDemoMap(cookies)).toEqual(before);
    });
  });

  it('answers Pierre not found for a rename of P1 or a redraw of A in Parking Démo, which stays unchanged', async () => {
    const sophieCookies = await signIn(sophie);
    const before = await parkingDemoMap(sophieCookies);
    const stored = structuredClone(maps.levels);
    const cookies = await dashboardCookieFor(server, pierre);

    const responses = [await routes.renameLevel(cookies, demoLevel(p1Of(before)), 'N1'), await routes.editAisle(cookies, routeOf(before, 'A'), aisleA1)];

    for (const response of responses) {
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual(LOT_NOT_FOUND);
    }
    expect(maps.levels).toEqual(stored);
  });

  it('answers Pierre level or aisle not found when he names Sophie’s level or aisle under his own lot', async () => {
    const sophieCookies = await signIn(sophie);
    const before = await parkingDemoMap(sophieCookies);
    const cookies = await dashboardCookieFor(server, pierre);

    expect((await routes.renameLevel(cookies, { lotId: GARAGE_ROY_ID, levelId: p1Of(before) }, 'N1')).json()).toMatchObject({ statusCode: 404, error: 'LEVEL_NOT_FOUND' });
    expect((await routes.editAisle(cookies, { ...routeOf(before, 'A'), lotId: GARAGE_ROY_ID }, aisleA1)).json()).toMatchObject({
      statusCode: 404,
      error: 'AISLE_NOT_FOUND',
    });
    expect(await parkingDemoMap(sophieCookies)).toEqual(before);
  });

  function addParkingDemoLevel(cookies: Cookies, code: string) {
    return server.inject({ method: 'POST', url: `/v1/dashboard/lots/${PARKING_DEMO_ID}/levels`, cookies, headers: writeHeader, payload: { code } });
  }

});
