import { afterEach, describe, expect, it } from 'vitest';
import type { CreatedGate, GateDeviceKey, GateQrLink } from '@palier/shared-types';
import type { FastifyInstance } from 'fastify';
import { isSignedWith, readGateToken, type GateToken } from '../../src/domain/entries/gateToken.ts';
import { hashDeviceKey } from '../../src/domain/gates/hashDeviceKey.ts';
import { ENTREE_DEMO_ID, ENTREE_ROY_DEVICE_KEY, ENTREE_ROY_ID } from '../../src/seed/fixtures/gates.ts';
import { pierre, sophie } from './fakes/dashboardFixtures.ts';
import { dashboardCookieFor, startDashboardServer } from './fakes/dashboardServer.ts';
import type { FakeLotGateRepository } from './fakes/fakeLotGateRepository.ts';
import { entreePrincipale, lotGateRoutesOf, sortieNord, type LotGateRoutes } from './fakes/lotGateRoutes.ts';
import { PARKING_DEMO_ID } from '../../src/seed/fixtures/parkingDemo.ts';
import type { Cookies } from './fakes/lotMapRoutes.ts';

const KEY_REGENERATIONS_PER_WINDOW = 10;
const TEN_MINUTES_IN_SECONDS = 600;

describe('dashboard gate secret routes', () => {
  let server: FastifyInstance;
  let gates: FakeLotGateRepository;
  let routes: LotGateRoutes;

  afterEach(() => server.close());

  async function pierreOnGarageRoy(): Promise<Cookies> {
    ({ server, lotGates: gates } = startDashboardServer());
    routes = lotGateRoutesOf(server);
    return dashboardCookieFor(server, pierre);
  }

  function heartbeat(deviceKey: string, gateId = ENTREE_ROY_ID) {
    return server.inject({ method: 'POST', url: `/v1/gates/${gateId}/heartbeat`, headers: { authorization: `Bearer ${deviceKey}` } });
  }

  function storedSecretOf(gateId: string): string | null {
    return gates.gates.find(({ id }) => id === gateId)?.qrSecret ?? null;
  }

  async function tokenOf(cookies: Cookies, gateId: string): Promise<GateToken | null> {
    return readGateToken((await routes.readQrLink(cookies, gateId)).json<GateQrLink>().link);
  }

  describe('regenerating the device key', () => {
    it('answers a new key once, uncached; the controller holding the old one is refused, the new one heard', async () => {
      const cookies = await pierreOnGarageRoy();
      expect((await heartbeat(ENTREE_ROY_DEVICE_KEY)).statusCode).toBe(204);

      const replaced = await routes.replaceDeviceKey(cookies, ENTREE_ROY_ID);

      expect(replaced.statusCode).toBe(200);
      expect(replaced.headers['cache-control']).toBe('no-store');
      const { gateId, deviceKey } = replaced.json<GateDeviceKey>();
      expect(gateId).toBe(ENTREE_ROY_ID);
      expect(deviceKey).not.toBe(ENTREE_ROY_DEVICE_KEY);
      expect((await heartbeat(ENTREE_ROY_DEVICE_KEY)).statusCode).toBe(401);
      expect((await heartbeat(deviceKey)).statusCode).toBe(204);
      expect(gates.deviceKeys.filter((key) => key.gateId === ENTREE_ROY_ID && key.revokedAt === null).map(({ keyHash }) => keyHash)).toEqual([hashDeviceKey(deviceKey)]);
    });

    it('lets the key answered when the gate was added authenticate it', async () => {
      const cookies = await pierreOnGarageRoy();

      const { gateId, deviceKey } = (await routes.addGate(cookies, entreePrincipale)).json<CreatedGate>();

      expect((await heartbeat(deviceKey, gateId)).statusCode).toBe(204);
    });

    describe('when a member regenerates too often', () => {
      async function regenerateTimes(count: number, cookies: Cookies): Promise<string> {
        let latestKey = ENTREE_ROY_DEVICE_KEY;
        for (let regenerated = 0; regenerated < count; regenerated += 1) {
          latestKey = (await routes.replaceDeviceKey(cookies, ENTREE_ROY_ID)).json<GateDeviceKey>().deviceKey;
        }
        return latestKey;
      }

      it('refuses the 11th in 10 minutes with 429 and Retry-After, and the current key keeps working', async () => {
        const cookies = await pierreOnGarageRoy();
        const currentKey = await regenerateTimes(KEY_REGENERATIONS_PER_WINDOW, cookies);

        const refused = await routes.replaceDeviceKey(cookies, ENTREE_ROY_ID);

        expect(refused.statusCode).toBe(429);
        expect(refused.headers['retry-after']).toBe(String(TEN_MINUTES_IN_SECONDS));
        expect(refused.json()).toMatchObject({ error: 'TOO_MANY_KEY_REGENERATIONS' });
        expect((await heartbeat(currentKey)).statusCode).toBe(204);
      });

      it('counts each member separately', async () => {
        const pierres = await pierreOnGarageRoy();
        const sophies = await dashboardCookieFor(server, sophie);
        await regenerateTimes(KEY_REGENERATIONS_PER_WINDOW + 1, pierres);

        const regenerated = await lotGateRoutesOf(server, PARKING_DEMO_ID).replaceDeviceKey(sophies, ENTREE_DEMO_ID);

        expect(regenerated.statusCode).toBe(200);
      });

      it('does not count a malformed request', async () => {
        const cookies = await pierreOnGarageRoy();
        for (let attempt = 0; attempt < KEY_REGENERATIONS_PER_WINDOW + 1; attempt += 1) {
          await routes.replaceDeviceKey(cookies, 'not-a-uuid');
        }

        expect((await routes.replaceDeviceKey(cookies, ENTREE_ROY_ID)).statusCode).toBe(200);
      });
    });
  });

  describe('the QR link', () => {
    it.each([
      ['an entry gate', entreePrincipale],
      ['an exit gate', sortieNord],
    ])('signs the link of %s with that gate’s own secret, never answering the secret', async (_case, draft) => {
      const cookies = await pierreOnGarageRoy();
      const { gateId } = (await routes.addGate(cookies, draft)).json<CreatedGate>();

      const read = await routes.readQrLink(cookies, gateId);

      expect(read.headers['cache-control']).toBe('no-store');
      const link = read.json<GateQrLink>().link;
      expect(link.startsWith('https://palier.app/q/palier1.')).toBe(true);
      const token = readGateToken(link);
      expect(token?.gateId).toBe(gateId);
      expect(token !== null && isSignedWith(token, storedSecretOf(gateId))).toBe(true);
      expect(read.body).not.toContain(storedSecretOf(gateId) ?? 'none');
    });

    it('gives a gate without a secret one on the first print, and the same link after', async () => {
      const cookies = await pierreOnGarageRoy();
      const roy = gates.gates.find(({ id }) => id === ENTREE_ROY_ID);
      if (roy !== undefined) {
        roy.qrSecret = null;
      }

      const first = await routes.readQrLink(cookies, ENTREE_ROY_ID);

      expect(first.statusCode).toBe(200);
      expect(storedSecretOf(ENTREE_ROY_ID)).not.toBeNull();
      expect((await routes.readQrLink(cookies, ENTREE_ROY_ID.toUpperCase())).json()).toEqual(first.json());
    });
  });

  describe('regenerating the QR secret', () => {
    it('signs the next link with a new secret, so the printed one no longer verifies', async () => {
      const cookies = await pierreOnGarageRoy();
      const printed = await tokenOf(cookies, ENTREE_ROY_ID);
      const before = storedSecretOf(ENTREE_ROY_ID);

      const replaced = await routes.replaceQrSecret(cookies, ENTREE_ROY_ID);

      expect(replaced.statusCode).toBe(204);
      const after = storedSecretOf(ENTREE_ROY_ID);
      expect(after).not.toBe(before);
      expect(printed !== null && isSignedWith(printed, after)).toBe(false);
      const reprinted = await tokenOf(cookies, ENTREE_ROY_ID);
      expect(reprinted !== null && isSignedWith(reprinted, after)).toBe(true);
    });
  });
});
