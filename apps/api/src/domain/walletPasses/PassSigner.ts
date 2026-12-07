import type { WalletPass } from './WalletPass.ts';

// The .pkpass bytes: pass.json, images, manifest and the signature over the manifest.
export interface PassSigner {
  sign(pass: WalletPass): Buffer;
}
