import type { DashboardLotMap } from '@palier/shared-types';
import { aisleMinorErrors } from '@palier/shared-types/aisleMinor';
import { type FakeResponse, refused } from './fakeDashboardData.ts';
import type { MemberMaps } from './fakeMapRoutes.ts';

const MINOR_REQUEST = /^PUT \/lots\/([^/]+)\/aisles\/([^/]+)\/beacon-minor$/;

export function isAisleMinorRequest(request: string): boolean {
  return MINOR_REQUEST.test(request);
}

// Keeps the API's rules: the shared range, one minor per lot, and no change of the exit lane.
export function routeAisleMinor({ maps, ownedLotIds }: MemberMaps, request: string, body: Record<string, unknown>): FakeResponse {
  const [, lotId = '', aisleId = ''] = MINOR_REQUEST.exec(request) ?? [];
  const map = ownedLotIds.has(lotId) ? maps.get(lotId) : undefined;
  if (map === undefined) {
    return refused(404, 'LOT_NOT_FOUND');
  }
  const changed = withMinor(map, aisleId, Number(body['beaconMinor']));
  if (typeof changed === 'string') {
    return refused(changed === 'AISLE_NOT_FOUND' ? 404 : 409, changed);
  }
  maps.set(lotId, changed);
  return { status: 200, body: changed };
}

function withMinor(map: DashboardLotMap, aisleId: string, beaconMinor: number): DashboardLotMap | string {
  if (aisleMinorErrors({ beaconMinor }).beaconMinor !== undefined) {
    return 'AISLE_MINOR_INVALID';
  }
  const aisles = map.levels.flatMap((level) => level.aisles);
  if (!aisles.some(({ id, isExitLane }) => id === aisleId && !isExitLane)) {
    return 'AISLE_NOT_FOUND';
  }
  if (aisles.some(({ id, beaconMinor: taken }) => id !== aisleId && taken === beaconMinor)) {
    return 'AISLE_MINOR_TAKEN';
  }
  const levels = map.levels.map((level) => ({ ...level, aisles: level.aisles.map((aisle) => (aisle.id === aisleId ? { ...aisle, beaconMinor } : aisle)) }));
  return { ...map, levels };
}
