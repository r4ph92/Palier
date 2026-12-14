import type { DashboardErrorCode } from '@palier/shared-types';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { DashboardRefusedError } from '../../domain/dashboard/DashboardRefusedError.ts';
import { LOT_LOCK_WAIT_SECONDS } from '../../domain/lots/lotLockWait.ts';
import { handleServerError } from '../handleServerError.ts';
import { DashboardHttpRefusal } from './DashboardHttpRefusal.ts';

const STATUS_BY_REASON: Record<DashboardErrorCode, number> = {
  UNAUTHORIZED: 401,
  CSRF_HEADER_MISSING: 403,
  LEGAL_NAME_INVALID: 400,
  OPERATOR_EXISTS: 409,
  NO_OPERATOR: 409,
  LOT_NOT_FOUND: 404,
  OPERATOR_NOT_FOUND: 404,
  STRIPE_UNAVAILABLE: 503,
  LOT_NAME_REQUIRED: 400,
  LOT_NAME_INVALID: 400,
  LOT_ADDRESS_REQUIRED: 400,
  LOT_ADDRESS_INVALID: 400,
  LOT_LATITUDE_INVALID: 400,
  LOT_LONGITUDE_INVALID: 400,
  LOT_CAPACITY_INVALID: 400,
  PRICING_INCREMENT_CENTS_INVALID: 400,
  PRICING_INCREMENT_MINUTES_INVALID: 400,
  PRICING_DAILY_CAP_REQUIRED: 400,
  PRICING_DAILY_CAP_INVALID: 400,
  PRICING_DAILY_CAP_BELOW_INCREMENT: 400,
  PRICING_HOLD_QUOTA_INVALID: 400,
  TOO_MANY_LOTS: 429,
  TOO_MANY_PRICING_CHANGES: 429,
  TOO_MANY_KEY_REGENERATIONS: 429,
  TOO_MANY_SPOT_SERVICE_CHANGES: 429,
  TOO_MANY_MINOR_CHANGES: 429,
  TOO_MANY_AISLE_REMOVALS: 429,
  TOO_MANY_LEVEL_REMOVALS: 429,
  BEACON_MAJORS_EXHAUSTED: 503,
  LOT_BUSY: 503,
  LEVEL_CODE_INVALID: 400,
  LEVEL_CODE_TAKEN: 409,
  LEVEL_LIMIT_REACHED: 409,
  LEVEL_ORDER_INVALID: 409,
  LEVEL_NOT_FOUND: 404,
  AISLE_CODE_INVALID: 400,
  AISLE_CODE_TAKEN: 409,
  AISLE_CODE_RESERVED: 400,
  AISLE_MINOR_INVALID: 400,
  AISLE_MINOR_TAKEN: 409,
  AISLE_RECTANGLE_INVALID: 400,
  AISLE_NOT_FOUND: 404,
  VEHICLE_ENTERING: 409,
  AISLE_IN_USE: 409,
  LEVEL_IN_USE: 409,
  ONLINE_LOT_KEEPS_A_LEVEL: 409,
  BATTERY_PERCENT_INVALID: 400,
  SPOT_NOT_FOUND: 404,
  SESSION_NOT_FOUND: 404,
  SPOT_RANGE_INVALID: 400,
  SPOT_DISTANCE_INVALID: 400,
  SPOT_LIMIT_REACHED: 409,
  SPOT_NUMBER_TAKEN: 409,
  SPOT_IN_USE: 409,
  SPOT_STILL_ASSIGNED: 409,
  SPOT_NOT_FREE: 409,
  GATE_NOT_FOUND: 404,
  GATE_NAME_REQUIRED: 400,
  GATE_NAME_INVALID: 400,
  GATE_NAME_TAKEN: 409,
  GATE_ENDPOINT_NOT_HTTPS: 400,
  GATE_ENDPOINT_REQUIRED: 400,
  GATE_EXIT_ID_ON_ENTRY: 400,
  GATE_ENTRY_AISLE_ON_EXIT: 400,
  GATE_EXIT_LIMIT: 409,
  GATE_LIMIT_REACHED: 409,
  LOT_NOT_READY: 409,
  ATTESTATION_DAY_INVALID: 400,
  ATTESTATION_DAY_IN_FUTURE: 400,
  ATTESTATION_NOTE_INVALID: 400,
};

export function handleDashboardError(error: FastifyError, request: FastifyRequest, reply: FastifyReply): FastifyReply {
  if (!(error instanceof DashboardRefusedError || error instanceof DashboardHttpRefusal)) {
    return handleServerError(error, request, reply);
  }
  const statusCode = STATUS_BY_REASON[error.reason];
  if (error.reason === 'LOT_BUSY') {
    reply.header('Retry-After', LOT_LOCK_WAIT_SECONDS);
  }
  if (error.reason === 'BEACON_MAJORS_EXHAUSTED') {
    request.log.error({ reason: error.reason }, 'Lot creation refused: no beacon major left');
  }
  return reply.status(statusCode).send({ statusCode, error: error.reason, message: error.message, ...valuesOf(error) });
}

function valuesOf(error: DashboardRefusedError | DashboardHttpRefusal): { readonly values?: Readonly<Record<string, string>> } {
  return error instanceof DashboardRefusedError && Object.keys(error.values).length > 0 ? { values: error.values } : {};
}
