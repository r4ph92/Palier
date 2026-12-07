import type { AssignedSpot } from './entries.ts';
import type { TariffPolicy } from './lotPricing.ts';
import type { ExitReceipt } from './parkingSessions.ts';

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
  // This browser's cookie names a session still open in this lot: the page shows it instead of a second entry (#56).
  readonly openSessionHere: boolean;
}

// #58: the page's language, kept on the intent so the session link and the receipt emails read it back. French when absent.
export interface WebPaymentRequest extends WebEntryQrRequest {
  readonly language?: 'fr' | 'en';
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

// #56: what the visitor's cookie finds, and nothing about any other session. No id: the page needs none.
export interface WebOpenSession {
  readonly kind: 'open';
  readonly lotName: string;
  readonly spot: AssignedSpot;
  readonly enteredAt: string;
  readonly elapsedMinutes: number;
  readonly amountCents: number;
  readonly dailyCapCents: number;
}

export interface WebSessionReceipt extends ExitReceipt {
  readonly kind: 'receipt';
  readonly lotName: string;
  readonly enteredAt: string;
  readonly cardLast4: string | null;
}

// Closed without a receipt to show: cancelled before the barrier or closed by staff.
export interface WebEndedSession {
  readonly kind: 'ended';
  readonly lotName: string;
}

// #57: the visitor left but Stripe has not settled the capture yet; the receipt follows once the retry takes it (decision 026).
export interface WebPendingReceipt {
  readonly kind: 'receipt-pending';
  readonly lotName: string;
}

export type WebSessionView = WebOpenSession | WebSessionReceipt | WebEndedSession | WebPendingReceipt;

export interface WebSessionResponse {
  readonly session: WebSessionView;
  // #59: whether the page offers « Recevoir le lien par texto » (an entered session still open, with texts delivered).
  readonly textLink: boolean;
  // #60: which « Ajouter à Apple Wallet » button the page shows; none off an iPhone, without a signer, or for a session not entered and open.
  readonly walletPass: WebWalletPassOffer;
}

// test: a pass signed by the development signer, which Wallet refuses; signed: Palier's real Pass Type ID certificate (decision 061).
export type WebWalletPassOffer = 'none' | 'test' | 'signed';

// #60: GET /v1/web/session/pass?language=fr|en; the cookie says whose session, the language which labels.
export interface WebWalletPassQuery {
  readonly language: 'fr' | 'en';
}

export type WebWalletPassRefusalCode = 'WALLET_PASSES_UNAVAILABLE' | 'SESSION_NOT_PASSABLE' | 'DEVICE_NOT_SUPPORTED' | 'TOO_MANY_PASSES';

// #59: the token read from the fragment of a texted link, sent once so the server sets this browser's cookie.
export interface WebSessionClaimRequest {
  readonly token: string;
}

export interface WebTextLinkRequest {
  readonly phone: string;
  readonly language: 'fr' | 'en';
}

export type WebTextLinkRefusalCode = 'INVALID_PHONE' | 'TOO_MANY_TEXTS' | 'SESSION_NOT_TEXTABLE' | 'TEXTS_UNAVAILABLE';

// #57: what the exit page sends when the camera opened an exit terminal's QR; the cookie says whose session leaves.
export type WebExitRequest = WebEntryQrRequest;

export type WebExitRefusalCode =
  | 'QR_NOT_RECOGNIZED'
  | 'NOT_AN_EXIT_GATE'
  | 'SESSION_NOT_FOUND'
  | 'QR_NOT_THIS_LOT'
  | 'ENTRY_NOT_CONFIRMED'
  | 'SESSION_CLOSED'
  | 'GATE_UNAVAILABLE'
  | 'PAYMENTS_UNAVAILABLE'
  | 'LOT_BUSY'
  | 'TOO_MANY_EXITS';

export interface WebExitRefusalBody {
  readonly statusCode: number;
  readonly error: WebExitRefusalCode;
  readonly message: string;
}
