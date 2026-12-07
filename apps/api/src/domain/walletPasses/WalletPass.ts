// What a Wallet pass shows, in the visitor's language. Never the plate, the card, an amount or the session id (decision 061).
export interface WalletPass {
  // SHA-256 of "wallet-pass:<token>": the same pass for the same session, and nothing that leads back to the token.
  readonly serialNumber: string;
  readonly description: string;
  readonly lotName: string;
  readonly spotNumber: string;
  readonly enteredAt: Date;
  // <WEB_ORIGIN>/session#<token>, the #59 link: in the QR and behind « Ouvrir ma session » on the back.
  readonly sessionLink: string;
  readonly expiresAt: Date;
  readonly labels: WalletPassLabels;
}

export interface WalletPassLabels {
  readonly spot: string;
  readonly entered: string;
  readonly openSession: string;
  readonly linkOnBack: string;
}
