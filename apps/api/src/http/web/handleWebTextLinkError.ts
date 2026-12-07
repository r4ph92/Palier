import type { WebTextLinkRefusalCode } from '@palier/shared-types';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { WebTextLinkRefusedError } from '../../domain/webEntries/WebTextLinkRefusedError.ts';
import { handleServerError } from '../handleServerError.ts';

const STATUS_BY_REASON: Record<WebTextLinkRefusalCode, number> = {
  INVALID_PHONE: 400,
  TOO_MANY_TEXTS: 429,
  SESSION_NOT_TEXTABLE: 409,
  TEXTS_UNAVAILABLE: 503,
};

// No refusal is logged: the request body holds the number, and nothing here may carry it to the log.
export function handleWebTextLinkError(error: FastifyError, request: FastifyRequest, reply: FastifyReply): FastifyReply {
  const refusal = refusalOf(error);
  if (refusal === undefined) {
    return handleServerError(error, request, reply);
  }
  const statusCode = STATUS_BY_REASON[refusal.reason];
  return reply.status(statusCode).send({ statusCode, error: refusal.reason, message: refusal.message });
}

// A number too long for the schema is as invalid as one with too few digits: the page shows the same message.
function refusalOf(error: FastifyError): WebTextLinkRefusedError | undefined {
  if (error instanceof WebTextLinkRefusedError) {
    return error;
  }
  const failsOnPhone = error.validation?.some((failure) => failure.instancePath === '/phone') === true;
  return failsOnPhone ? new WebTextLinkRefusedError('INVALID_PHONE') : undefined;
}
