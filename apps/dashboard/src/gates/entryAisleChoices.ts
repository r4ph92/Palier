import type { DashboardLotMap } from '@palier/shared-types';

// A parking aisle an entry gate can open onto; the exit lane never starts a guide.
export interface EntryAisleChoice {
  readonly id: string;
  readonly code: string;
  readonly levelCode: string;
}

// In the plan's order: levels by their order, aisles by code within each.
export function entryAisleChoicesOf(map: DashboardLotMap): readonly EntryAisleChoice[] {
  return map.levels.flatMap((level) => level.aisles.filter(({ isExitLane }) => !isExitLane).map(({ id, code }) => ({ id, code, levelCode: level.code })));
}
