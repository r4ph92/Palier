import type { WebEntryRefusalBody, WebEntryRefusalCode } from '@palier/shared-types';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { EntryRefusedError } from '../../domain/entries/EntryRefusedError.ts';
import { isWebEntryRefusalCode, WebEntryRefusedError } from '../../domain/webEntries/WebEntryRefusedError.ts';
import { handleServerError } from '../handleServerError.ts';
import { logLotRefusalCause } from '../logLotRefusalCause.ts';

const STATUS_BY_REASON: Record<WebEntryRefusalCode, number> = {
  QR_NOT_RECOGNIZED: 400,
  NOT_AN_ENTRY_GATE: 409,
  LOT_NOT_IN_SERVICE: 409,
  GATE_UNAVAILABLE: 503,
  GATE_SILENT: 503,
  OPERATOR_NOT_PAYABLE: 409,
  LOT_FULL: 409,
  PAYMENT_NOT_AUTHORIZED: 402,
  PAYMENTS_UNAVAILABLE: 503,
  TOO_MANY_ENTRIES: 429,
};

export function handleWebEntryError(error: FastifyError, request: FastifyRequest, reply: FastifyReply): FastifyReply {
  const refusal = refusalOf(error);
  if (refusal === undefined) {
    return handleServerError(error, request, reply);
  }
  logLotRefusalCause(refusal.cause, request, 'web entry refused');
  const statusCode = STATUS_BY_REASON[refusal.reason];
  const body: WebEntryRefusalBody = { statusCode, error: refusal.reason, message: refusal.message };
  return reply.status(statusCode).send(refusal.holdReleased === undefined ? body : { ...body, holdReleased: refusal.holdReleased });
}

// The gate checks the app shares refuse with its codes; the page answers the same ones.
function refusalOf(error: FastifyError): WebEntryRefusedError | undefined {
  if (error instanceof WebEntryRefusedError) {
    return error;
  }
  if (error instanceof EntryRefusedError && isWebEntryRefusalCode(error.reason)) {
    return new WebEntryRefusedError(error.reason, { cause: error.cause });
  }
  return error.validation === undefined ? undefined : new WebEntryRefusedError(validationRefusalOf(error.validation));
}

// A malformed payment id was never authorized by Stripe; any other refused body carries no readable QR.
function validationRefusalOf(failures: NonNullable<FastifyError['validation']>): WebEntryRefusalCode {
  return failures.some((failure) => failure.instancePath === '/paymentIntentId') ? 'PAYMENT_NOT_AUTHORIZED' : 'QR_NOT_RECOGNIZED';
}
