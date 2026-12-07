import { AISLE_REMOVAL_ERROR_CODES } from './aisleRemoval.ts';
import { GATE_ERROR_CODES } from './dashboardGates.ts';
import { LEVEL_REMOVAL_ERROR_CODES } from './levelRemoval.ts';
import { PRICING_ERROR_CODES } from './lotPricing.ts';
import { PUBLICATION_ERROR_CODES } from './publication.ts';
import { SESSION_ERROR_CODES } from './sessionTimeline.ts';
import { SPOT_ERROR_CODES } from './spotErrors.ts';

// The one list of codes: the type derives from it, and the dashboard checks an answer's code against it.
export const DASHBOARD_ERROR_CODES = [
  'UNAUTHORIZED',
  'CSRF_HEADER_MISSING',
  'LEGAL_NAME_INVALID',
  'OPERATOR_EXISTS',
  'NO_OPERATOR',
  'LOT_NOT_FOUND',
  'OPERATOR_NOT_FOUND',
  'STRIPE_UNAVAILABLE',
  'LOT_NAME_REQUIRED',
  'LOT_NAME_INVALID',
  'LOT_ADDRESS_REQUIRED',
  'LOT_ADDRESS_INVALID',
  'LOT_LATITUDE_INVALID',
  'LOT_LONGITUDE_INVALID',
  'LOT_CAPACITY_INVALID',
  ...PRICING_ERROR_CODES,
  'TOO_MANY_LOTS',
  'TOO_MANY_PRICING_CHANGES',
  'BEACON_MAJORS_EXHAUSTED',
  'LOT_BUSY',
  'LEVEL_CODE_INVALID',
  'LEVEL_CODE_TAKEN',
  'LEVEL_LIMIT_REACHED',
  'LEVEL_ORDER_INVALID',
  'LEVEL_NOT_FOUND',
  ...LEVEL_REMOVAL_ERROR_CODES,
  'AISLE_CODE_INVALID',
  'AISLE_CODE_TAKEN',
  'AISLE_CODE_RESERVED',
  'AISLE_MINOR_INVALID',
  'AISLE_MINOR_TAKEN',
  'AISLE_RECTANGLE_INVALID',
  'AISLE_NOT_FOUND',
  ...AISLE_REMOVAL_ERROR_CODES,
  'VEHICLE_ENTERING',
  'TOO_MANY_MINOR_CHANGES',
  'BATTERY_PERCENT_INVALID',
  'SPOT_NOT_FOUND',
  'SPOT_RANGE_INVALID',
  'SPOT_DISTANCE_INVALID',
  'SPOT_LIMIT_REACHED',
  'SPOT_NUMBER_TAKEN',
  'SPOT_IN_USE',
  ...SPOT_ERROR_CODES,
  ...SESSION_ERROR_CODES,
  ...GATE_ERROR_CODES,
  ...PUBLICATION_ERROR_CODES,
] as const;

export type DashboardErrorCode = (typeof DASHBOARD_ERROR_CODES)[number];

export interface DashboardErrorBody {
  readonly statusCode: number;
  readonly error: string;
  readonly message: string;
  // Fills the dictionary sentence of the code, like the taken spot number of SPOT_NUMBER_TAKEN.
  readonly values?: Readonly<Record<string, string>>;
}
