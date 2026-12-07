import type { WalletPassSigning } from './config/walletPassSigning.ts';
import type { WebWalletPasses } from './domain/walletPasses/WebWalletPasses.ts';
import { developmentPassCredentials } from './infrastructure/wallet/developmentPassCredentials.ts';
import { PasskitPassSigner } from './infrastructure/wallet/PasskitPassSigner.ts';

export interface WalletPassComposition {
  readonly signing: WalletPassSigning;
  readonly webOrigin: string | null;
}

// The development signer and Palier's real one are the same code over different certificates (decision 061).
export function composeWalletPasses({ signing, webOrigin }: WalletPassComposition): WebWalletPasses | null {
  if (signing.kind === 'none') {
    return null;
  }
  if (webOrigin === null) {
    throw new Error('WEB_ORIGIN is required to sign Wallet passes: the pass carries the session link.');
  }
  if (signing.kind === 'development') {
    return { signer: new PasskitPassSigner(developmentPassCredentials()), webOrigin, offer: 'test' };
  }
  return { signer: new PasskitPassSigner(signing.credentials), webOrigin, offer: 'signed' };
}
