import type { AisleDraft, AisleEdit, DashboardLotMap, DashboardMapLevel, LevelOrderRequest } from '@palier/shared-types';
import { beaconBatteryErrors, LOW_BATTERY_PERCENT } from '@palier/shared-types/beaconBattery';
import { type FakeResponse, refused } from './fakeDashboardData.ts';
import { NO_BATTERY_READING } from './fakeMapData.ts';

const MAP_REQUEST = /^(GET|POST|PUT|DELETE) \/lots\/([^/]+)\/(map|levels(?:\/[^/]+(?:\/aisles)?)?|aisles\/[^/]+(?:\/beacon-battery)?)$/;
// What the fake API stamps on a reading, so a test can read the time the page shows.
export const FAKE_READING_TIME = '2026-11-13T19:05:00.000Z';
const STATUS_BY_REFUSAL: Readonly<Record<string, number>> = { LEVEL_NOT_FOUND: 404, AISLE_NOT_FOUND: 404, BATTERY_PERCENT_INVALID: 400 };

let nextId = 0;

function newId(): string {
  nextId += 1;
  return `00000000-0000-4000-8000-${String(900_000_000_000 + nextId)}`;
}

export function isMapRequest(request: string): boolean {
  return MAP_REQUEST.test(request);
}

// Keeps the API's rules on a member's own maps: codes and minors taken, a full order, the exit lane with the first level.
export interface MemberMaps {
  readonly maps: Map<string, DashboardLotMap>;
  readonly ownedLotIds: ReadonlySet<string>;
}

export function routeMap({ maps, ownedLotIds }: MemberMaps, request: string, body: Record<string, unknown>): FakeResponse {
  const [, method = '', lotId = '', resource = ''] = MAP_REQUEST.exec(request) ?? [];
  const map = ownedLotIds.has(lotId) ? maps.get(lotId) : undefined;
  if (map === undefined) {
    return refused(404, 'LOT_NOT_FOUND');
  }
  const changed = changedMap(map, routeOf(method, resource), body);
  if (typeof changed === 'string') {
    return refused(STATUS_BY_REFUSAL[changed] ?? 409, changed);
  }
  maps.set(lotId, changed);
  return { status: 200, body: changed };
}

type MapChange = (map: DashboardLotMap, id: string, body: Record<string, unknown>) => DashboardLotMap | string;

interface MapRoute {
  readonly key: string;
  readonly id: string;
}

// "PUT aisles/<id>" becomes the key "PUT aisles/:id" and the id; "levels/order" keeps its literal segment.
function routeOf(method: string, resource: string): MapRoute {
  const [collection = '', id = '', child] = resource.split('/');
  const idSegment = id === '' || id === 'order' ? id : ':id';
  const key = [collection, idSegment, child].filter((segment) => segment !== undefined && segment !== '').join('/');
  return { key: `${method} ${key}`, id };
}

const MAP_CHANGES: Readonly<Record<string, MapChange>> = {
  'POST levels': (map, _id, body) => withLevel(map, String(body['code'])),
  'PUT levels/order': (map, _id, body) => reordered(map, body as unknown as LevelOrderRequest),
  'PUT levels/:id': (map, id, body) => withLevelCode(map, id, String(body['code'])),
  'POST levels/:id/aisles': (map, id, body) => withAisle(map, id, body as unknown as AisleDraft),
  'PUT aisles/:id': (map, id, body) => withAisleEdit(map, id, body as unknown as AisleEdit),
  'PUT aisles/:id/beacon-battery': (map, id, body) => withBattery(map, id, Number(body['percent'])),
  'DELETE aisles/:id': (map, id) => withoutAisle(map, id),
  'DELETE levels/:id': (map, id) => withoutLevel(map, id),
};

function changedMap(map: DashboardLotMap, { key, id }: MapRoute, body: Record<string, unknown>): DashboardLotMap | string {
  return MAP_CHANGES[key]?.(map, id, body) ?? map;
}

function withLevel(map: DashboardLotMap, code: string): DashboardLotMap | string {
  if (map.levels.some((level) => level.code === code)) {
    return 'LEVEL_CODE_TAKEN';
  }
  const exitLane = { id: newId(), code: 'Sortie', beaconMinor: 0, isExitLane: true, rectangle: null, spotCount: 0, ...NO_BATTERY_READING };
  const level: DashboardMapLevel = { id: newId(), code, displayOrder: map.levels.length + 1, aisles: map.levels.length === 0 ? [exitLane] : [] };
  return { ...map, levels: [...map.levels, level] };
}

function reordered(map: DashboardLotMap, { levelIds, fromLevelIds }: LevelOrderRequest): DashboardLotMap | string {
  const levels = levelIds.map((id) => map.levels.find((level) => level.id === id));
  const isStale = fromLevelIds.join() !== map.levels.map(({ id }) => id).join();
  if (isStale || levels.length !== map.levels.length || levels.some((level) => level === undefined)) {
    return 'LEVEL_ORDER_INVALID';
  }
  return { ...map, levels: levels.map((level, index) => ({ ...(level as DashboardMapLevel), displayOrder: index + 1 })) };
}

function withAisle(map: DashboardLotMap, levelId: string, aisle: AisleDraft): DashboardLotMap | string {
  const level = map.levels.find(({ id }) => id === levelId);
  if (level === undefined) {
    return 'LEVEL_NOT_FOUND';
  }
  if (level.aisles.some(({ code }) => code === aisle.code)) {
    return 'AISLE_CODE_TAKEN';
  }
  if (map.levels.some(({ aisles }) => aisles.some(({ beaconMinor }) => beaconMinor === aisle.beaconMinor))) {
    return 'AISLE_MINOR_TAKEN';
  }
  const added = { id: newId(), ...aisle, isExitLane: false, spotCount: 0, ...NO_BATTERY_READING };
  const levels = map.levels.map((level) => (level.id === levelId ? { ...level, aisles: [added, ...level.aisles] } : level));
  return { ...map, levels };
}

function withLevelCode(map: DashboardLotMap, levelId: string, code: string): DashboardLotMap | string {
  if (!map.levels.some(({ id }) => id === levelId)) {
    return 'LEVEL_NOT_FOUND';
  }
  if (map.levels.some((level) => level.id !== levelId && level.code === code)) {
    return 'LEVEL_CODE_TAKEN';
  }
  return { ...map, levels: map.levels.map((level) => (level.id === levelId ? { ...level, code } : level)) };
}

// The exit lane is never edited, as the API answers.
function withAisleEdit(map: DashboardLotMap, aisleId: string, { code, rectangle }: AisleEdit): DashboardLotMap | string {
  const level = map.levels.find(({ aisles }) => aisles.some(({ id, isExitLane }) => id === aisleId && !isExitLane));
  if (level === undefined) {
    return 'AISLE_NOT_FOUND';
  }
  if (level.aisles.some(({ id, code: taken }) => id !== aisleId && taken === code)) {
    return 'AISLE_CODE_TAKEN';
  }
  const levels = map.levels.map((each) => ({ ...each, aisles: each.aisles.map((aisle) => (aisle.id === aisleId ? { ...aisle, code, rectangle } : aisle)) }));
  return { ...map, levels };
}

// The exit lane is never removed, as the API answers; a test sets an AISLE_IN_USE answer for an aisle still in use.
function withoutAisle(map: DashboardLotMap, aisleId: string): DashboardLotMap | string {
  if (!map.levels.some(({ aisles }) => aisles.some(({ id, isExitLane }) => id === aisleId && !isExitLane))) {
    return 'AISLE_NOT_FOUND';
  }
  return { ...map, levels: map.levels.map((level) => ({ ...level, aisles: level.aisles.filter(({ id }) => id !== aisleId) })) };
}

// The exit lane moves to the first remaining level, as the API does; a test sets an answer for a level in use or an online lot's last level.
function withoutLevel(map: DashboardLotMap, levelId: string): DashboardLotMap | string {
  const removed = map.levels.find(({ id }) => id === levelId);
  if (removed === undefined) {
    return 'LEVEL_NOT_FOUND';
  }
  const exitLanes = removed.aisles.filter(({ isExitLane }) => isExitLane);
  const levels = map.levels
    .filter(({ id }) => id !== levelId)
    .map((level, index) => ({ ...level, displayOrder: index + 1, aisles: index === 0 ? [...level.aisles, ...exitLanes] : level.aisles }));
  return { ...map, levels };
}

function withBattery(map: DashboardLotMap, aisleId: string, percent: number): DashboardLotMap | string {
  if (beaconBatteryErrors({ percent }).percent !== undefined) {
    return 'BATTERY_PERCENT_INVALID';
  }
  if (!map.levels.some(({ aisles }) => aisles.some(({ id }) => id === aisleId))) {
    return 'AISLE_NOT_FOUND';
  }
  const reading = { batteryPercent: percent, batteryReportedAt: FAKE_READING_TIME, batteryStatus: percent <= LOW_BATTERY_PERCENT ? 'LOW' : 'OK' } as const;
  const levels = map.levels.map((level) => ({ ...level, aisles: level.aisles.map((aisle) => (aisle.id === aisleId ? { ...aisle, ...reading } : aisle)) }));
  return { ...map, levels };
}
