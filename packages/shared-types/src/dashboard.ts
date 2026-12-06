import type { BatteryStatus } from './beaconBattery.ts';
import { isValidDisplayText } from './displayText.ts';
import { GATE_ERROR_CODES } from './dashboardGates.ts';
import type { GateHealth, GateKind } from './gates.ts';
import { PRICING_ERROR_CODES, type LotPricingSettings } from './lotPricing.ts';
import { PUBLICATION_ERROR_CODES } from './publication.ts';
import type { AisleRectangle } from './parkingSessions.ts';
import { SESSION_ERROR_CODES } from './sessionTimeline.ts';
import { SPOT_CHECK_ERROR_CODES, SPOT_SERVICE_ERROR_CODES } from './spotErrors.ts';
import type { SpotState } from './spotStates.ts';

// Every mutating /v1/dashboard request carries this header; a cross-site form cannot set it.
export const DASHBOARD_CSRF_HEADER = 'x-requested-with';
export const DASHBOARD_CSRF_VALUE = 'palier-dashboard';

export const LEGAL_NAME_LENGTH = { minimum: 2, maximum: 120 } as const;

// Counted in code points after trimming, with no invisible character: see isValidDisplayText.
export function isValidLegalName(legalName: string): boolean {
  return isValidDisplayText(legalName, LEGAL_NAME_LENGTH);
}

export type KycStatus = 'NOT_STARTED' | 'PENDING' | 'ACTION_REQUIRED' | 'VERIFIED';

export interface DashboardUser {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
}

export interface DashboardOperator {
  readonly id: string;
  readonly legalName: string;
  readonly kycStatus: KycStatus;
}

export interface StripeOnboardingLink {
  readonly url: string;
}

export interface DashboardMeResponse {
  readonly user: DashboardUser;
  readonly operator: DashboardOperator | null;
}

export interface CreateOperatorRequest {
  readonly legalName: string;
}

export interface DashboardLot {
  readonly id: string;
  readonly name: string;
  readonly isOnline: boolean;
}

// Coordinates are null only for a lot made before #64; beaconMajor is null only for a lot inserted without one before #64, and past 65 535 the insert fails (decision 032).
export interface DashboardLotDetails extends DashboardLot {
  readonly address: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly capacity: number;
  readonly beaconMajor: number | null;
  readonly pricing: LotPricingSettings | null;
}

export interface LevelSpotCounts {
  readonly code: string;
  readonly counts: Readonly<Record<SpotState, number>>;
}

// SPOTS_TO_CHECK: the counter is above the places taken, and the difference needs a physical check. COUNTER_BELOW: the counter is under them.
export interface CounterGap {
  readonly kind: 'SPOTS_TO_CHECK' | 'COUNTER_BELOW';
  readonly spots: number;
}

export interface DashboardLotOccupancy {
  readonly lotId: string;
  readonly lotName: string;
  readonly vehicleCount: number;
  readonly levels: readonly LevelSpotCounts[];
  readonly occupiedOrAssignedCount: number;
  readonly counterGap: CounterGap;
  // Gates silent for more than 2 minutes, named in the warning above the figures.
  readonly silentGateNames: readonly string[];
}

// rectangle is null for the exit lane, which is not drawn, and for an aisle whose stored shape the read boundary refuses.
export interface DashboardMapAisle {
  readonly id: string;
  readonly code: string;
  readonly beaconMinor: number;
  readonly isExitLane: boolean;
  readonly rectangle: AisleRectangle | null;
  // The last reading of the aisle's beacon battery, and what it means now: UNKNOWN past 90 days (decision 036).
  readonly batteryPercent: number | null;
  readonly batteryReportedAt: string | null;
  readonly batteryStatus: BatteryStatus;
}

// Levels come in display order, which is also the order spots are handed out in; aisles by code, the exit lane last.
export interface DashboardMapLevel {
  readonly id: string;
  readonly code: string;
  readonly displayOrder: number;
  readonly aisles: readonly DashboardMapAisle[];
}

// What an operator needs to program the lot's beacons: the platform UUID, the lot's major and each aisle's minor.
export interface DashboardLotMap {
  readonly lotId: string;
  readonly lotName: string;
  readonly platformUuid: string;
  readonly beaconMajor: number | null;
  readonly levels: readonly DashboardMapLevel[];
}

export interface DashboardGateHealth {
  readonly id: string;
  readonly name: string;
  readonly kind: GateKind;
  readonly health: GateHealth;
  readonly lastHeartbeatAt: string | null;
  // Raw seconds over the last 7 days; null when no passage was measured. The page rounds it once.
  readonly averagePresenceSeconds: number | null;
}

// now is the server's clock, so the page tells today from another day as the server judged the gates.
export interface DashboardLotEquipment {
  readonly lotId: string;
  readonly lotName: string;
  readonly now: string;
  readonly gates: readonly DashboardGateHealth[];
}

// A spot of an aisle as the operator manages it; a retired spot is never listed.
export interface DashboardSpot {
  readonly id: string;
  readonly number: string;
  readonly state: SpotState;
  readonly isEv: boolean;
  readonly isAccessible: boolean;
  readonly isOversize: boolean;
  readonly distanceToExit: number;
}

// The aisle's spots in natural order (A-2 before A-10), with the lot's spot count and capacity: the page warns when spots outnumber it.
export interface DashboardAisleSpots {
  readonly aisleId: string;
  readonly spots: readonly DashboardSpot[];
  readonly spotCount: number;
  readonly capacity: number;
}

export const SPOT_CHECK_REASONS = ['WRONG_AISLE', 'WRONG_SPOT', 'REPORTED_TAKEN', 'STALE_SESSION'] as const;

// Why a spot was flagged for a physical check: its driver parked in another aisle, in another spot of the same aisle, or reported it taken;
// or an operator closed the stale session that held it, so nobody saw the vehicle leave.
export type SpotCheckReason = (typeof SPOT_CHECK_REASONS)[number];

// A flagged spot of a lot, oldest flag first. The reason is null for a flag raised before reasons were recorded, or by the seed:spot-state script.
export interface DashboardSpotToCheck {
  readonly spotId: string;
  readonly number: string;
  readonly levelCode: string;
  readonly aisleCode: string;
  readonly since: string;
  readonly reason: SpotCheckReason | null;
  readonly state: SpotState;
  // False while the spot is occupied-unknown, assigned or held, or an active session still points at it: a clear would be refused.
  readonly clearable: boolean;
  // An active session has it as its assigned or confirmed spot, whatever state the spot shows.
  readonly heldBySession: boolean;
}

// The page's whole answer: the lot's name for the title, and its flagged spots.
export interface DashboardSpotsToCheck {
  readonly lotName: string;
  readonly spots: readonly DashboardSpotToCheck[];
}

// Every level of the lot, each once, in the new order; fromLevelIds is the order the page showed when the operator moved a level.
export interface LevelOrderRequest {
  readonly levelIds: readonly string[];
  readonly fromLevelIds: readonly string[];
}

export type DashboardLotListResponse = readonly DashboardLot[];

export type DashboardTestUserListResponse = readonly DashboardUser[];

export interface DashboardTestSignInRequest {
  readonly userId: string;
}

export interface DashboardSignInResponse {
  readonly user: DashboardUser;
}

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
  'AISLE_CODE_INVALID',
  'AISLE_CODE_TAKEN',
  'AISLE_CODE_RESERVED',
  'AISLE_MINOR_INVALID',
  'AISLE_MINOR_TAKEN',
  'AISLE_RECTANGLE_INVALID',
  'AISLE_NOT_FOUND',
  'BATTERY_PERCENT_INVALID',
  'SPOT_NOT_FOUND',
  'SPOT_RANGE_INVALID',
  'SPOT_DISTANCE_INVALID',
  'SPOT_LIMIT_REACHED',
  'SPOT_NUMBER_TAKEN',
  'SPOT_IN_USE',
  ...SPOT_CHECK_ERROR_CODES,
  ...SPOT_SERVICE_ERROR_CODES,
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
