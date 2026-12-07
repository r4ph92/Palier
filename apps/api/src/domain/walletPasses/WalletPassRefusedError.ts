import type { WebWalletPassRefusalCode } from '@palier/shared-types';

const MESSAGES: Record<WebWalletPassRefusalCode, string> = {
  WALLET_PASSES_UNAVAILABLE: 'Wallet passes are unavailable.',
  SESSION_NOT_PASSABLE: 'This session is not open.',
  DEVICE_NOT_SUPPORTED: 'Wallet passes are offered on an iPhone only.',
  TOO_MANY_PASSES: 'Too many passes requested. Try again later.',
};

export class WalletPassRefusedError extends Error {
  readonly reason: WebWalletPassRefusalCode;

  constructor(reason: WebWalletPassRefusalCode) {
    super(MESSAGES[reason]);
    this.name = 'WalletPassRefusedError';
    this.reason = reason;
  }
}
