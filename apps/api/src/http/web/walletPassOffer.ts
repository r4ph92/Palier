import type { WebWalletPassOffer } from '@palier/shared-types';
import type { FastifyRequest } from 'fastify';
import type { WebWalletPasses } from '../../domain/walletPasses/WebWalletPasses.ts';
import { isEnteredOpenWebSession } from '../../domain/webEntries/findWebSession.ts';
import type { WebSessionRecord } from '../../domain/webEntries/WebSessionFinder.ts';

// Wallet passes open on an iPhone only; an iPad or a computer would download a file it cannot use.
const IPHONE_USER_AGENT = /\biPhone\b/;

export function isIPhoneRequest(request: FastifyRequest): boolean {
  return IPHONE_USER_AGENT.test(request.headers['user-agent'] ?? '');
}

// #60: the page shows the button exactly when the pass route would serve the pass.
export function walletPassOffer(request: FastifyRequest, record: WebSessionRecord, walletPasses: WebWalletPasses | null): WebWalletPassOffer {
  if (walletPasses === null || !isIPhoneRequest(request) || !isEnteredOpenWebSession(record)) {
    return 'none';
  }
  return walletPasses.offer;
}
