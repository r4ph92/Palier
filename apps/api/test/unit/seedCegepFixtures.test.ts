import { describe, expect, it } from 'vitest';
import { hashDeviceKey } from '../../src/domain/gates/hashDeviceKey.ts';
import { EXIT_LANE_CODE, EXIT_LANE_MINOR } from '@palier/shared-types/beacons';
import {
  CEGEP_FIELD_TEST_FREE_SPOTS,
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
  it('belongs to the demo operator, at the Parking Démo price, with its own beacon major', () => {
    expect(cegepSorelTracyLot).toMatchObject({
      name: 'Cégep de Sorel-Tracy',
      address: '3000, boulevard de Tracy, Sorel-Tracy (Québec) J3R 5B9',
      operatorId: parkingDemoLot.operatorId,
      pricingPolicy: parkingDemoLot.pricingPolicy,
      dailyCapCents: parkingDemoLot.dailyCapCents,
      beaconMajor: 4,
      isOnline: true,
    });
  });

  it('pins the lot list at the middle of the parking', () => {
    expect([cegepSorelTracyLot.latitude, cegepSorelTracyLot.longitude]).toEqual(['46.015006', '-73.147721']);
  });

  it('has one level EXT with its lanes, aisles A to D and the exit lane of the north-west beacon', () => {
    expect(cegepSorelTracyLevels.map(({ code }) => code)).toEqual(['EXT']);
    expect(cegepSorelTracyLevels[0]?.driveNetwork).toBeDefined();
    expect(cegepSorelTracyAisles.map(({ code, beaconMinor, isExitLane }) => [code, beaconMinor, isExitLane ?? false])).toEqual([
      ['A', 1, false],
      ['B', 2, false],
      ['C', 3, false],
      ['D', 4, false],
      [EXIT_LANE_CODE, EXIT_LANE_MINOR, true],
    ]);
  });

  it('leaves free only the 18 spots beside the three row beacons, and counts every other one as a vehicle', () => {
    const free = cegepSorelTracySpots.filter(({ state }) => state === 'AVAILABLE').map(({ number }) => number);

    expect(cegepSorelTracyLot.capacity).toBe(172);
    expect(free.sort()).toEqual([...CEGEP_FIELD_TEST_FREE_SPOTS].sort());
    expect(free).toHaveLength(18);
    expect(cegepSorelTracyLot.vehicleCount).toBe(172 - 18);
  });

  it('opens Entrée Cégep from the south road, onto no aisle, and sets Sortie Cégep up like Sortie Démo', () => {
    const sortieDemo = gateFixtures.find(({ id }) => id === SORTIE_DEMO_ID);

    expect(gateFixtures.find(({ id }) => id === ENTREE_CEGEP_ID)).toMatchObject({ name: 'Entrée Cégep', kind: 'ENTRY', lotId: CEGEP_SOREL_TRACY_ID });
    expect(gateFixtures.find(({ id }) => id === ENTREE_CEGEP_ID)?.entryAisleId).toBeUndefined();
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
