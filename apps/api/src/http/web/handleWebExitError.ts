import type { WebExitRefusalBody, WebExitRefusalCode } from '@palier/shared-types';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { EntryRefusedError } from '../../domain/entries/EntryRefusedError.ts';
import { WebExitRefusedError } from '../../domain/webExits/WebExitRefusedError.ts';
import { handleServerError } from '../handleServerError.ts';

const STATUS_BY_REASON: Record<WebExitRefusalCode, number> = {
  QR_NOT_RECOGNIZED: 400,
  NOT_AN_EXIT_GATE: 409,
  SESSION_NOT_FOUND: 404,
  QR_NOT_THIS_LOT: 409,
  ENTRY_NOT_CONFIRMED: 409,
  SESSION_CLOSED: 409,
  GATE_UNAVAILABLE: 503,
  PAYMENTS_UNAVAILABLE: 503,
  LOT_BUSY: 503,
  TOO_MANY_EXITS: 429,
};

export function handleWebExitError(error: FastifyError, request: FastifyRequest, reply: FastifyReply): FastifyReply {
  const refusal = refusalOf(error);
  if (refusal === undefined) {
    return handleServerError(error, request, reply);
  }
  const statusCode = STATUS_BY_REASON[refusal.reason];
  const body: WebExitRefusalBody = { statusCode, error: refusal.reason, message: refusal.message };
  return reply.status(statusCode).send(body);
}

// The gate token check the entry shares answers QR_NOT_RECOGNIZED; any body the schema refuses carries no readable QR either.
function refusalOf(error: FastifyError): WebExitRefusedError | undefined {
  if (error instanceof WebExitRefusedError) {
    return error;
  }
  if (error instanceof EntryRefusedError && error.reason === 'QR_NOT_RECOGNIZED') {
    return new WebExitRefusedError('QR_NOT_RECOGNIZED');
  }
  return error.validation === undefined ? undefined : new WebExitRefusedError('QR_NOT_RECOGNIZED');
}
