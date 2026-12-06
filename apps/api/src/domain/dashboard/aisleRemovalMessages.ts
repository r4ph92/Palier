import type { DashboardErrorCode } from '@palier/shared-types';

// The refusal only a removal has; the others are the lot map's.
export type AisleRemovalRefusal = Extract<DashboardErrorCode, 'AISLE_IN_USE'>;

export const AISLE_REMOVAL_MESSAGES: Readonly<Record<AisleRemovalRefusal, string>> = {
  AISLE_IN_USE: 'Aisle in use; try again after the vehicle leaves.',
};
