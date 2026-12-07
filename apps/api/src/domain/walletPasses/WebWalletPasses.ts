import type { PassSigner } from './PassSigner.ts';

// Null in the route dependencies without a signer: the page then offers no pass and the route refuses.
export interface WebWalletPasses {
  readonly signer: PassSigner;
  // WEB_ORIGIN, never the request's Host header, as for the texted link (decision 060).
  readonly webOrigin: string;
  // test: the development signer's pass, labelled « Passe Wallet (test) » on the page.
  readonly offer: 'test' | 'signed';
}
