import type { SessionLinkLanguage } from './sessionLinkText.ts';

// What Stripe holds for one entry payment: the address the wallet or the card form shared, and the page's language at payment.
export interface VisitorContact {
  readonly email: string;
  readonly language: SessionLinkLanguage;
}

// Read at each send, never kept by Palier (decision 062): Stripe holds the address with the payment method.
export interface VisitorContacts {
  // Null when the visitor shared no address, or the intent is not a web entry's.
  contactOf(paymentIntentId: string): Promise<VisitorContact | null>;
}
