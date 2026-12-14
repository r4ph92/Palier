import type { aisle, level, parkingLot, spot } from '../../infrastructure/postgres/schema.ts';
import { geoPositionOf } from '../lotFrame.ts';
import { layOutOutdoorLot, type LaidOutSpot } from '../outdoorLotLayout.ts';
import { SEEDED_CELLULAR_NOTE, SEEDED_WIFI_NOTE } from './attestations.ts';
import { CEGEP_SOREL_TRACY_LAYOUT, CEGEP_SOREL_TRACY_PIN } from './cegepSorelTracyLayout.ts';
import { LAVOIE_OPERATOR_ID } from './operators.ts';
import { SEEDED_PRICING_POLICY } from './pricing.ts';

export const CEGEP_SOREL_TRACY_ID = '00000000-0000-4000-8000-000000000204';
const LEVEL_EXT_ID = '00000000-0000-4000-8000-000000000304';
export const CEGEP_AISLE_A_ID = '00000000-0000-4000-8000-000000000408';
const AISLE_IDS: Readonly<Record<string, string>> = {
  A: CEGEP_AISLE_A_ID,
  B: '00000000-0000-4000-8000-000000000409',
  C: '00000000-0000-4000-8000-000000000410',
  D: '00000000-0000-4000-8000-000000000411',
};
const VERIFIED_AT = new Date('2026-10-01T12:00:00Z');
// The golden ratio spreads the taken spots evenly without a visible stripe; 0.4 takes about 40 % of them.
const GOLDEN_RATIO_FRACTION = 0.6180339887;
const OCCUPIED_SHARE = 0.4;

type SpotFixture = typeof spot.$inferInsert;

const laidOutLot = layOutOutdoorLot(CEGEP_SOREL_TRACY_LAYOUT);

export const cegepSorelTracySpots: SpotFixture[] = laidOutLot.spots.map(cegepSpot);

const occupiedSpotCount = cegepSorelTracySpots.filter(({ state }) => state === 'OCCUPIED').length;
const pin = geoPositionOf(CEGEP_SOREL_TRACY_LAYOUT.frame, CEGEP_SOREL_TRACY_PIN);

// An outdoor lot guided by GPS (decision 064): no beacon major, the level carries its lanes and each spot its corners.
export const cegepSorelTracyLot: typeof parkingLot.$inferInsert = {
  id: CEGEP_SOREL_TRACY_ID,
  operatorId: LAVOIE_OPERATOR_ID,
  name: 'Cégep de Sorel-Tracy',
  address: '3000, boulevard de Tracy, Sorel-Tracy (Québec) J3R 5B9',
  latitude: pin.latitude.toFixed(6),
  longitude: pin.longitude.toFixed(6),
  beaconMajor: null,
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

export const cegepSorelTracyAisles: (typeof aisle.$inferInsert)[] = Object.entries(AISLE_IDS).map(([code, id], index) => ({
  id,
  levelId: LEVEL_EXT_ID,
  lotId: CEGEP_SOREL_TRACY_ID,
  code,
  beaconMinor: index + 1,
}));

function cegepSpot({ number, aisleCode, corners, distanceToExit }: LaidOutSpot, index: number): SpotFixture {
  return {
    aisleId: aisleIdOf(aisleCode),
    lotId: CEGEP_SOREL_TRACY_ID,
    number,
    distanceToExit,
    mapCorners: corners,
    state: isSeededOccupied(index) ? 'OCCUPIED' : 'AVAILABLE',
  };
}

function aisleIdOf(aisleCode: string): string {
  const aisleId = AISLE_IDS[aisleCode];
  if (aisleId === undefined) {
    throw new Error(`The Cégep layout names lane ${aisleCode}, which has no seeded aisle.`);
  }
  return aisleId;
}

function isSeededOccupied(index: number): boolean {
  return (index * GOLDEN_RATIO_FRACTION) % 1 < OCCUPIED_SHARE;
}
