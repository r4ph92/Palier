import { AISLE_MINOR_LIMITS } from './beacons.ts';
import type { DashboardErrorCode } from './dashboard.ts';
import { fieldErrorsOf, isWholeNumberWithin, type FieldErrors } from './fieldErrors.ts';

// A new minor for an aisle drivers park in, after its beacon was reprogrammed or replaced; the exit lane keeps minor 0.
export interface AisleMinorChange {
  readonly beaconMinor: number;
}

export type AisleMinorField = 'beaconMinor';

export type AisleMinorErrorCode = Extract<DashboardErrorCode, 'AISLE_MINOR_INVALID'>;

export type AisleMinorErrors = FieldErrors<AisleMinorField, AisleMinorErrorCode>;

// The one rule for a new minor, applied by the dashboard before sending and by the API before writing.
export function aisleMinorErrors({ beaconMinor }: AisleMinorChange): AisleMinorErrors {
  return fieldErrorsOf<AisleMinorField, AisleMinorErrorCode>([
    ['beaconMinor', isWholeNumberWithin(beaconMinor, AISLE_MINOR_LIMITS) ? null : 'AISLE_MINOR_INVALID'],
  ]);
}
