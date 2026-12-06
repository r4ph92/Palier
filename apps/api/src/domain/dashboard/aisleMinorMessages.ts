import type { DashboardErrorCode } from '@palier/shared-types';

// The refusal only a minor change has; the others are the lot map's.
export type AisleMinorRefusal = Extract<DashboardErrorCode, 'VEHICLE_ENTERING'>;

export const AISLE_MINOR_MESSAGES: Readonly<Record<AisleMinorRefusal, string>> = {
  VEHICLE_ENTERING: 'A vehicle has just entered; try again in a few minutes.',
};
