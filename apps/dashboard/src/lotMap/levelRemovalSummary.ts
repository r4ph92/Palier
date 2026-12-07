import type { DashboardMapLevel } from '@palier/shared-types';

// Where the exit lane goes when its level is removed: to the first other level, or with the last one.
export type ExitLaneFate = { readonly kind: 'moves'; readonly toLevel: string } | { readonly kind: 'goes' } | { readonly kind: 'stays' };

// What a level removal takes with it, so the question names it before anything is sent.
export interface LevelRemovalSummary {
  readonly aisleCodes: readonly string[];
  readonly spotCount: number;
  readonly exitLane: ExitLaneFate;
}

export function levelRemovalSummaryOf(level: DashboardMapLevel, levels: readonly DashboardMapLevel[]): LevelRemovalSummary {
  const parkingAisles = level.aisles.filter(({ isExitLane }) => !isExitLane);
  return {
    aisleCodes: parkingAisles.map(({ code }) => code),
    spotCount: parkingAisles.reduce((total, { spotCount }) => total + spotCount, 0),
    exitLane: exitLaneFateOf(level, levels),
  };
}

function exitLaneFateOf(level: DashboardMapLevel, levels: readonly DashboardMapLevel[]): ExitLaneFate {
  if (!level.aisles.some(({ isExitLane }) => isExitLane)) {
    return { kind: 'stays' };
  }
  const firstRemaining = levels.find(({ id }) => id !== level.id);
  return firstRemaining === undefined ? { kind: 'goes' } : { kind: 'moves', toLevel: firstRemaining.code };
}
