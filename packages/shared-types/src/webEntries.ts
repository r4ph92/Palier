import type { AssignedSpot } from './entries.ts';
import type { TariffPolicy } from './lotPricing.ts';

// How the entry page takes the payment: Stripe.js with the publishable key, or the test simulation's single button (decision 054).
export type WebCheckout = { readonly kind: 'stripe'; readonly publishableKey: string } | { readonly kind: 'simulated' };

// What the page sends at every step: the entry terminal's QR, the link the camera opened or the bare token after it.
export interface WebEntryQrRequest {
  readonly qrContent: string;
}

// Read when the page opens: nothing is held, assigned or opened. A full lot answers here with no free spot, not with a refusal.
export interface WebEntryQuoteResponse {
  readonly lotName: string;
  readonly freeSpotCount: number;
  readonly tariff: TariffPolicy;
  // What the card will hold until exit: the daily cap (Q19).
  readonly holdCents: number;
  readonly checkout: WebCheckout;
}

// The intent the page confirms with Apple Pay, Google Pay or the card form; clientSecret is null in the simulation.
export interface WebPaymentResponse {
  readonly paymentIntentId: string;
  readonly clientSecret: string | null;
}

export interface WebEntryRequest extends WebEntryQrRequest {
  readonly paymentIntentId: string;
}

export interface WebEntryResponse {
  readonly spot: AssignedSpot;
  readonly barrierOpened: true;
}

export type WebEntryRefusalCode =
  | 'QR_NOT_RECOGNIZED'
  | 'NOT_AN_ENTRY_GATE'
  | 'LOT_NOT_IN_SERVICE'
  | 'GATE_UNAVAILABLE'
  | 'GATE_SILENT'
  | 'OPERATOR_NOT_PAYABLE'
  | 'LOT_FULL'
  | 'PAYMENT_NOT_AUTHORIZED'
  | 'PAYMENTS_UNAVAILABLE'
  | 'TOO_MANY_ENTRIES';

export interface WebEntryRefusalBody {
  readonly statusCode: number;
  readonly error: WebEntryRefusalCode;
  readonly message: string;
  // LOT_FULL after the payment only: whether Stripe confirmed the authorization was cancelled.
  readonly holdReleased?: boolean;
}
