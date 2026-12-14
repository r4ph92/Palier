import { describe, expect, it } from 'vitest';
import { hashDeviceKey } from '../../src/domain/gates/hashDeviceKey.ts';
import {
  CEGEP_AISLE_A_ID,
  CEGEP_SOREL_TRACY_ID,
  cegepSorelTracyAisles,
  cegepSorelTracyLevels,
  cegepSorelTracyLot,
  cegepSorelTracySpots,
} from '../../src/seed/fixtures/cegepSorelTracy.ts';
import {
  ENTREE_CEGEP_DEVICE_KEY,
  ENTREE_CEGEP_ID,
  gateDeviceKeyFixtures,
  gateFixtures,
  SORTIE_CEGEP_DEVICE_KEY,
  SORTIE_CEGEP_ID,
  SORTIE_DEMO_ID,
} from '../../src/seed/fixtures/gates.ts';
import { parkingDemoLot } from '../../src/seed/fixtures/parkingDemo.ts';

describe('the seeded Cégep de Sorel-Tracy (decision 064)', () => {
  it('belongs to the demo operator, at the Parking Démo price, guided by GPS without a beacon major', () => {
    expect(cegepSorelTracyLot).toMatchObject({
      name: 'Cégep de Sorel-Tracy',
      address: '3000, boulevard de Tracy, Sorel-Tracy (Québec) J3R 5B9',
      operatorId: parkingDemoLot.operatorId,
      pricingPolicy: parkingDemoLot.pricingPolicy,
      dailyCapCents: parkingDemoLot.dailyCapCents,
      beaconMajor: null,
      isOnline: true,
    });
  });

  it('pins the lot list at the middle of the parking', () => {
    expect([cegepSorelTracyLot.latitude, cegepSorelTracyLot.longitude]).toEqual(['46.015006', '-73.147721']);
  });

  it('has one level EXT with its lanes, and aisles A to D', () => {
    expect(cegepSorelTracyLevels.map(({ code }) => code)).toEqual(['EXT']);
    expect(cegepSorelTracyLevels[0]?.driveNetwork).toBeDefined();
    expect(cegepSorelTracyAisles.map(({ code, beaconMinor, mapPolygon }) => [code, beaconMinor, mapPolygon])).toEqual([
      ['A', 1, undefined],
      ['B', 2, undefined],
      ['C', 3, undefined],
      ['D', 4, undefined],
    ]);
  });

  it('counts as many vehicles as occupied spots, about 40 % of its 172', () => {
    const occupied = cegepSorelTracySpots.filter(({ state }) => state === 'OCCUPIED').length;

    expect(cegepSorelTracyLot.capacity).toBe(172);
    expect(cegepSorelTracyLot.vehicleCount).toBe(occupied);
    expect(occupied / 172).toBeCloseTo(0.4, 1);
    expect(cegepSorelTracySpots.every(({ state }) => state === 'OCCUPIED' || state === 'AVAILABLE')).toBe(true);
  });

  it('opens Entrée Cégep onto aisle A and sets Sortie Cégep up like Sortie Démo', () => {
    const sortieDemo = gateFixtures.find(({ id }) => id === SORTIE_DEMO_ID);

    expect(gateFixtures.find(({ id }) => id === ENTREE_CEGEP_ID)).toMatchObject({ name: 'Entrée Cégep', kind: 'ENTRY', lotId: CEGEP_SOREL_TRACY_ID, entryAisleId: CEGEP_AISLE_A_ID });
    expect(gateFixtures.find(({ id }) => id === SORTIE_CEGEP_ID)).toMatchObject({
      name: 'Sortie Cégep',
      lotId: CEGEP_SOREL_TRACY_ID,
      kind: sortieDemo?.kind,
      integrationKind: sortieDemo?.integrationKind,
      hasLoops: sortieDemo?.hasLoops,
      exitIdKind: sortieDemo?.exitIdKind,
    });
  });

  it('gives each Cégep gate its own device key', () => {
    expect(gateDeviceKeyFixtures).toContainEqual(expect.objectContaining({ gateId: ENTREE_CEGEP_ID, keyHash: hashDeviceKey(ENTREE_CEGEP_DEVICE_KEY) }));
    expect(gateDeviceKeyFixtures).toContainEqual(expect.objectContaining({ gateId: SORTIE_CEGEP_ID, keyHash: hashDeviceKey(SORTIE_CEGEP_DEVICE_KEY) }));
  });
});
