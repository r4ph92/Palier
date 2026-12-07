import type { WebCheckout } from '@palier/shared-types';

export interface WalletHoldRequest {
  readonly gateId: string;
  readonly amountCents: number;
  // Null only in demo mode, when the operator has no connected account: the hold then stays on the platform.
  readonly destinationAccountId: string | null;
}

export interface PreparedWalletHold {
  readonly paymentIntentId: string;
  // Null in the simulation: there is nothing for Stripe.js to confirm.
  readonly clientSecret: string | null;
}

export interface AuthorizedWalletHold {
  readonly customerId: string;
  readonly cardLast4: string | null;
}

// The part of Stripe the entry page pays with: Apple Pay, Google Pay or a card, confirmed in the visitor's browser (Q44).
export interface WalletPayments {
  readonly checkout: WebCheckout;
  // A new customer and an unconfirmed intent the page confirms, saving the card for off-session use. Throws EntryRefusedError PAYMENTS_UNAVAILABLE.
  prepare(request: WalletHoldRequest): Promise<PreparedWalletHold>;
  // Null unless the intent is one prepare made for exactly this request, authorized and saved for off-session use.
  // Throws EntryRefusedError PAYMENTS_UNAVAILABLE when Stripe cannot answer.
  findAuthorized(paymentIntentId: string, expected: WalletHoldRequest): Promise<AuthorizedWalletHold | null>;
}
