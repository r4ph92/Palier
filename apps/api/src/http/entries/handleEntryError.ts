import type { EntryRefusalBody, EntryRefusalCode } from '@palier/shared-types';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { EntryRefusedError } from '../../domain/entries/EntryRefusedError.ts';
import { ENTRY_WINDOW_MINUTES } from '../../domain/entries/entryLimit.ts';
import { handleServerError } from '../handleServerError.ts';
import { logLotRefusalCause } from '../logLotRefusalCause.ts';

const STATUS_BY_REASON: Record<EntryRefusalCode, number> = {
  QR_NOT_RECOGNIZED: 400,
  NOT_AN_ENTRY_GATE: 409,
  LOT_NOT_IN_SERVICE: 409,
  GATE_UNAVAILABLE: 503,
  GATE_SILENT: 503,
  OPERATOR_NOT_PAYABLE: 409,
  PREREQUISITES_MISSING: 409,
  LOT_FULL: 409,
  NO_SUITABLE_SPOT: 409,
  ALREADY_INSIDE: 409,
  CARD_DECLINED: 402,
  PAYMENTS_UNAVAILABLE: 503,
  TOO_MANY_ENTRIES: 429,
  TARIFF_CHANGED: 409,
};

// The whole window, which is always enough to clear the limit.
const RETRY_AFTER_SECONDS = ENTRY_WINDOW_MINUTES * 60;

export function handleEntryError(error: FastifyError, request: FastifyRequest, reply: FastifyReply): FastifyReply {
  const refusal = refusalOf(error);
  if (refusal === undefined) {
    return handleServerError(error, request, reply);
  }
  logLotRefusalCause(refusal.cause, request, 'entry refused');
  const statusCode = STATUS_BY_REASON[refusal.reason];
  if (refusal.reason === 'TOO_MANY_ENTRIES') {
    reply.header('Retry-After', RETRY_AFTER_SECONDS);
  }
  const body: EntryRefusalBody = { statusCode, error: refusal.reason, message: refusal.message };
  const { authorizedCents, tariff } = refusal;
  return reply.status(statusCode).send({
    ...body,
    ...(authorizedCents === undefined ? {} : { authorizedCents }),
    ...(tariff === undefined ? {} : { tariff }),
  });
}

// A body the schema refuses carries no readable QR, so for the driver it is the same unrecognized QR.
function refusalOf(error: FastifyError): EntryRefusedError | undefined {
  if (error instanceof EntryRefusedError) {
    return error;
  }
  return error.validation === undefined ? undefined : new EntryRefusedError('QR_NOT_RECOGNIZED');
}
