import type { PassCredentials } from '../../../src/config/walletPassSigning.ts';
import type { WebWalletPasses } from '../../../src/domain/walletPasses/WebWalletPasses.ts';
import { developmentPassCredentials } from '../../../src/infrastructure/wallet/developmentPassCredentials.ts';
import { PasskitPassSigner } from '../../../src/infrastructure/wallet/PasskitPassSigner.ts';

let credentials: PassCredentials | null = null;

// Two RSA keys per start: made once per test file, as the server makes them once per start.
export function developmentCredentials(): PassCredentials {
  credentials ??= developmentPassCredentials();
  return credentials;
}

// What composeWalletPasses builds for WALLET_PASS_SIGNING=development, over the credentials a test can verify the signature with.
export function developmentWalletPasses(webOrigin: string): WebWalletPasses {
  return { signer: new PasskitPassSigner(developmentCredentials()), webOrigin, offer: 'test' };
}

export const IPHONE_USER_AGENT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
export const MAC_USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';
