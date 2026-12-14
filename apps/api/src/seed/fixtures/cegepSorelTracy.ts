import { EXIT_LANE_CODE, EXIT_LANE_MINOR } from '@palier/shared-types/beacons';
import type { aisle, level, parkingLot, spot } from '../../infrastructure/postgres/schema.ts';
import { geoPositionOf } from '../lotFrame.ts';
import { layOutOutdoorLot, type LaidOutSpot } from '../outdoorLotLayout.ts';
import { SEEDED_CELLULAR_NOTE, SEEDED_WIFI_NOTE } from './attestations.ts';
import { CEGEP_SOREL_TRACY_LAYOUT, CEGEP_SOREL_TRACY_PIN } from './cegepSorelTracyLayout.ts';
import { LAVOIE_OPERATOR_ID } from './operators.ts';
import { SEEDED_PRICING_POLICY } from './pricing.ts';

export const CEGEP_SOREL_TRACY_ID = '00000000-0000-4000-8000-000000000204';
const LEVEL_EXT_ID = '00000000-0000-4000-8000-000000000304';
const AISLE_IDS: Readonly<Record<string, string>> = {
  A: '00000000-0000-4000-8000-000000000408',
  B: '00000000-0000-4000-8000-000000000409',
  C: '00000000-0000-4000-8000-000000000410',
  D: '00000000-0000-4000-8000-000000000411',
};
const EXIT_LANE_ID = '00000000-0000-4000-8000-000000000412';
export const CEGEP_BEACON_MAJOR = 4;
const VERIFIED_AT = new Date('2026-10-01T12:00:00Z');
// Field test of 14 December 2026: only the spots within reach of the three row beacons are free, so every driver
// is assigned one and gets « Êtes-vous bien en … ? ». Aisle A has no beacon.
export const CEGEP_FIELD_TEST_FREE_SPOTS: ReadonlySet<string> = new Set([
  'B-1', 'B-2', 'B-3', 'B-4', 'B-5', 'B-6',
  'C-1', 'C-2', 'C-3', 'C-4', 'C-5', 'C-6',
  'D-3', 'D-4', 'D-5', 'D-6', 'D-7', 'D-8',
]);

type SpotFixture = typeof spot.$inferInsert;

const laidOutLot = layOutOutdoorLot(CEGEP_SOREL_TRACY_LAYOUT);

export const cegepSorelTracySpots: SpotFixture[] = laidOutLot.spots.map(cegepSpot);

const occupiedSpotCount = cegepSorelTracySpots.filter(({ state }) => state === 'OCCUPIED').length;
const pin = geoPositionOf(CEGEP_SOREL_TRACY_LAYOUT.frame, CEGEP_SOREL_TRACY_PIN);

// An outdoor lot guided by GPS (decision 064): the level carries its lanes and each spot its corners; beacons only place the arrival.
export const cegepSorelTracyLot: typeof parkingLot.$inferInsert = {
  id: CEGEP_SOREL_TRACY_ID,
  operatorId: LAVOIE_OPERATOR_ID,
  name: 'Cégep de Sorel-Tracy',
  address: '3000, boulevard de Tracy, Sorel-Tracy (Québec) J3R 5B9',
  latitude: pin.latitude.toFixed(6),
  longitude: pin.longitude.toFixed(6),
  beaconMajor: CEGEP_BEACON_MAJOR,
  pricingPolicy: SEEDED_PRICING_POLICY,
  dailyCapCents: 2500,
  capacity: cegepSorelTracySpots.length,
  vehicleCount: occupiedSpotCount,
  isOnline: true,
  wifiVerifiedAt: VERIFIED_AT,
  wifiNote: SEEDED_WIFI_NOTE,
  cellVerifiedAt: VERIFIED_AT,
  cellNote: SEEDED_CELLULAR_NOTE,
};

export const cegepSorelTracyLevels: (typeof level.$inferInsert)[] = [
  { id: LEVEL_EXT_ID, lotId: CEGEP_SOREL_TRACY_ID, code: 'EXT', displayOrder: 1, driveNetwork: laidOutLot.lanes },
];

// The exit beacon hangs at the north-west opening, where cars leave.
export const cegepSorelTracyAisles: (typeof aisle.$inferInsert)[] = [
  ...Object.entries(AISLE_IDS).map(([code, id], index) => ({ id, levelId: LEVEL_EXT_ID, lotId: CEGEP_SOREL_TRACY_ID, code, beaconMinor: index + 1 })),
  { id: EXIT_LANE_ID, levelId: LEVEL_EXT_ID, lotId: CEGEP_SOREL_TRACY_ID, code: EXIT_LANE_CODE, beaconMinor: EXIT_LANE_MINOR, isExitLane: true },
];

function cegepSpot({ number, aisleCode, corners, distanceToExit }: LaidOutSpot): SpotFixture {
  return {
    aisleId: aisleIdOf(aisleCode),
    lotId: CEGEP_SOREL_TRACY_ID,
    number,
    distanceToExit,
    mapCorners: corners,
    state: CEGEP_FIELD_TEST_FREE_SPOTS.has(number) ? 'AVAILABLE' : 'OCCUPIED',
  };
}

function aisleIdOf(aisleCode: string): string {
  const aisleId = AISLE_IDS[aisleCode];
  if (aisleId === undefined) {
    throw new Error(`The Cégep layout names aisle ${aisleCode}, which has no seeded aisle.`);
  }
  return aisleId;
}
