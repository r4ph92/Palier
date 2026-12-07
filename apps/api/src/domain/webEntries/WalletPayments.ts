import type { WebCheckout } from '@palier/shared-types';
import type { SessionLinkLanguage } from './sessionLinkText.ts';
import type { VisitorContacts } from './VisitorContacts.ts';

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
// #58: it also answers the address the visitor shared, kept by Stripe on the payment method, never by Palier.
export interface WalletPayments extends VisitorContacts {
  readonly checkout: WebCheckout;
  // A new customer and an unconfirmed intent the page confirms, saving the card for off-session use. Throws EntryRefusedError PAYMENTS_UNAVAILABLE.
  // The page's language rides in the intent's metadata, so the emails read it back with the address.
  prepare(request: WalletHoldRequest, language: SessionLinkLanguage): Promise<PreparedWalletHold>;
  // Null unless the intent is one prepare made for exactly this request, authorized and saved for off-session use.
  // Throws EntryRefusedError PAYMENTS_UNAVAILABLE when Stripe cannot answer.
  findAuthorized(paymentIntentId: string, expected: WalletHoldRequest): Promise<AuthorizedWalletHold | null>;
}
