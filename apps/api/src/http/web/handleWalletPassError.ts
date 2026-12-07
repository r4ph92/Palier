import type { WebWalletPassRefusalCode } from '@palier/shared-types';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { WalletPassRefusedError } from '../../domain/walletPasses/WalletPassRefusedError.ts';
import { handleServerError } from '../handleServerError.ts';

const STATUS_BY_REASON: Record<WebWalletPassRefusalCode, number> = {
  WALLET_PASSES_UNAVAILABLE: 503,
  SESSION_NOT_PASSABLE: 409,
  DEVICE_NOT_SUPPORTED: 409,
  TOO_MANY_PASSES: 429,
};

export function handleWalletPassError(error: FastifyError, request: FastifyRequest, reply: FastifyReply): FastifyReply {
  if (!(error instanceof WalletPassRefusedError)) {
    return handleServerError(error, request, reply);
  }
  const statusCode = STATUS_BY_REASON[error.reason];
  return reply.status(statusCode).send({ statusCode, error: error.reason, message: error.message });
}
