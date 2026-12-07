import type { DashboardErrorCode } from '@palier/shared-types';

// The refusals only a level removal has; the others are the lot map's.
export type LevelRemovalRefusal = Extract<DashboardErrorCode, 'LEVEL_IN_USE' | 'ONLINE_LOT_KEEPS_A_LEVEL'>;

export const LEVEL_REMOVAL_MESSAGES: Readonly<Record<LevelRemovalRefusal, string>> = {
  LEVEL_IN_USE: 'Level in use; try again after the vehicle leaves.',
  ONLINE_LOT_KEEPS_A_LEVEL: 'An online lot keeps at least one level.',
};
