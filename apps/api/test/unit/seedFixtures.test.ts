import { describe, expect, it } from 'vitest';
import { isSignedWith, readGateToken } from '../../src/domain/entries/gateToken.ts';
import { AMELIE_LAVOIE_ID, JULIE_TREMBLAY_ID, NADIA_BOUCHARD_ID } from '../../src/config/testPersonas.ts';
import { hashDeviceKey } from '../../src/domain/gates/hashDeviceKey.ts';
import {
  ENTREE_DEMO_ID,
  gateDeviceKeyFixtures,
  gateFixtures,
  seededQrLinks,
  SORTIE_DEMO_ID,
  SORTIE_PALIERS_DEVICE_KEY,
  SORTIE_PALIERS_ID,
} from '../../src/seed/fixtures/gates.ts';
import { parsePricingPolicy } from '../../src/domain/pricing/PricingPolicy.ts';
import { garageRoyLot } from '../../src/seed/fixtures/garageRoy.ts';
import { BEACON_MAJOR_SEQUENCE_START } from '../../src/infrastructure/postgres/lotSchema.ts';
import { aisleRectangleOf } from '../../src/domain/lots/AisleRectangle.ts';
import { parkingDemoAisles, parkingDemoLot } from '../../src/seed/fixtures/parkingDemo.ts';
import { PARKING_TEST_PALIERS_ID, parkingTestPaliersAisles, parkingTestPaliersLot, parkingTestPaliersSpots } from '../../src/seed/fixtures/parkingTestPaliers.ts';
import { vehicleFixtures } from '../../src/seed/fixtures/vehicles.ts';
import { seededLots } from '../../src/seed/seedDatabase.ts';

describe('seeded entry fixtures', () => {
  it('prints one QR link per gate, each signed with that gate secret', () => {
    const links = seededQrLinks();

    expect(links.map(({ gateName }) => gateName)).toEqual(['Entrée Démo', 'Sortie Démo', 'Entrée Roy', 'Entrée Paliers', 'Sortie Paliers', 'Entrée Cégep', 'Sortie Cégep']);
    for (const { gateName, link } of links) {
      const gate = gateFixtures.find(({ name }) => name === gateName);
      const token = readGateToken(link);
      expect(token?.gateId).toBe(gate?.id);
      expect(token !== null && isSignedWith(token, gate?.qrSecret ?? null)).toBe(true);
    }
  });

  it.each(seededLots.filter(({ isOnline }) => isOnline === true))(
    'gives online $name an exit gate to open',
    ({ id }) => {
      expect(gateFixtures.some(({ lotId, kind }) => lotId === id && kind === 'EXIT')).toBe(true);
    },
  );

  it('seeds Sortie Paliers like Sortie Démo, with its own device key', () => {
    const sortieDemo = gateFixtures.find(({ id }) => id === SORTIE_DEMO_ID);
    const sortiePaliers = gateFixtures.find(({ id }) => id === SORTIE_PALIERS_ID);
    const sameSetup = ({ kind, integrationKind, hasLoops, exitIdKind, verifiedAt }: (typeof gateFixtures)[number]) => ({
      kind,
      integrationKind,
      hasLoops,
      exitIdKind,
      verifiedAt,
    });

    expect(sortiePaliers).toMatchObject({ name: 'Sortie Paliers', lotId: PARKING_TEST_PALIERS_ID });
    expect(sortiePaliers && sameSetup(sortiePaliers)).toEqual(sortieDemo && sameSetup(sortieDemo));
    expect(gateDeviceKeyFixtures).toContainEqual(
      expect.objectContaining({ gateId: SORTIE_PALIERS_ID, keyHash: hashDeviceKey(SORTIE_PALIERS_DEVICE_KEY) }),
    );
  });

  it('prints the same Entrée Démo link at every seed', () => {
    expect(seededQrLinks()[0]?.link).toMatch(new RegExp(`^https://palier\\.app/q/palier1\\.${ENTREE_DEMO_ID}\\.`));
    expect(seededQrLinks()[0]).toEqual(seededQrLinks()[0]);
  });

  it('places the seeded lots at their Montréal coordinates', () => {
    expect([parkingDemoLot, parkingTestPaliersLot, garageRoyLot].map(({ latitude, longitude }) => [latitude, longitude])).toEqual([
      ['45.501650', '-73.567300'],
      ['45.505000', '-73.560000'],
      ['45.520000', '-73.580000'],
    ]);
  });

  it('seeds Parking Test Paliers with the spots of the allocation scenario', () => {
    expect(parkingTestPaliersSpots.map(({ number, distanceToExit, state }) => [number, distanceToExit, state ?? 'AVAILABLE'])).toEqual([
      ['A-1', 5, 'OCCUPIED'],
      ['A-2', 10, 'AVAILABLE'],
      ['C-1', 10, 'AVAILABLE'],
      ['C-2', 5, 'AVAILABLE'],
      ['C-3', 15, 'AVAILABLE'],
      ['D-1', 5, 'AVAILABLE'],
    ]);
  });

  it('gives Julie ABC 123 in Québec as her default vehicle and Nadia none', () => {
    expect(vehicleFixtures.filter(({ userId }) => userId === JULIE_TREMBLAY_ID)).toEqual([
      {
        userId: JULIE_TREMBLAY_ID,
        plate: 'ABC 123',
        plateKey: 'ABC123',
        province: 'QC',
        isDefault: true,
        isElectric: false,
        hasAccessiblePermit: false,
        isOversize: false,
      },
    ]);
    expect(vehicleFixtures.some(({ userId }) => userId === NADIA_BOUCHARD_ID)).toBe(false);
  });

  it('gives Amélie EVA 001 as an electric car with an accessible parking permit', () => {
    expect(vehicleFixtures.filter(({ userId }) => userId === AMELIE_LAVOIE_ID)).toEqual([
      expect.objectContaining({ plate: 'EVA 001', isElectric: true, hasAccessiblePermit: true, isOversize: false }),
    ]);
  });

  it.each([parkingDemoLot, garageRoyLot, parkingTestPaliersLot])('prices $name at 0,75 $ per started 15 minutes, capped at 25,00 $', (lot) => {
    expect(parsePricingPolicy(lot.pricingPolicy, lot.dailyCapCents ?? null)).toEqual({ incrementCents: 75, incrementMinutes: 15, dailyCapCents: 2500 });
  });

  it('gives every seeded lot a beacon major below the first one the platform hands out', () => {
    const majors = [parkingDemoLot, garageRoyLot, parkingTestPaliersLot].map(({ beaconMajor }) => beaconMajor ?? 0);

    expect(majors.every((major) => major > 0 && major < BEACON_MAJOR_SEQUENCE_START)).toBe(true);
  });

  it('draws aisles A and B of Parking Démo as two rectangles and leaves the exit lane undrawn', () => {
    expect(parkingDemoAisles.map(({ code, mapPolygon }) => [code, aisleRectangleOf(mapPolygon)])).toEqual([
      ['A', { kind: 'drawn', rectangle: { x: 0, y: 0, width: 100, height: 40 } }],
      ['B', { kind: 'drawn', rectangle: { x: 0, y: 50, width: 100, height: 40 } }],
      ['Sortie', { kind: 'absent' }],
    ]);
  });

  it('seeds no aisle shape the read boundary would reject', () => {
    const readings = [...parkingDemoAisles, ...parkingTestPaliersAisles].map(({ mapPolygon }) => aisleRectangleOf(mapPolygon).kind);

    expect(readings).not.toContain('rejected');
  });
});
