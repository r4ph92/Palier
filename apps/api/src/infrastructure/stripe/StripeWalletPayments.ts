import type Stripe from 'stripe';
import type { WebCheckout } from '@palier/shared-types';
import { EntryRefusedError } from '../../domain/entries/EntryRefusedError.ts';
import type { SessionLinkLanguage } from '../../domain/webEntries/sessionLinkText.ts';
import type { VisitorContact } from '../../domain/webEntries/VisitorContacts.ts';
import type { AuthorizedWalletHold, PreparedWalletHold, WalletHoldRequest, WalletPayments } from '../../domain/webEntries/WalletPayments.ts';

const CURRENCY = 'cad';
const AUTHORIZED = 'requires_capture';
const MISSING = 'resource_missing';
// Marks the customers and intents this page creates, so an intent made for anything else is never taken as an entry payment.
export const WEB_ENTRY_KIND = 'web-entry';

export interface WalletPaymentMethod {
  readonly card?: { readonly last4: string } | null;
  // #58: what the wallet or the card form shared; read at each send, never copied into Palier.
  readonly billing_details?: { readonly email: string | null } | null;
}

// What a retrieved intent says of the hold, its card and the account it pays.
export interface WalletIntent {
  readonly status: string;
  readonly amount: number;
  readonly currency: string;
  readonly capture_method: string;
  readonly setup_future_usage: string | null;
  readonly customer: string | { readonly id: string } | null;
  readonly payment_method: string | WalletPaymentMethod | null;
  readonly metadata: Stripe.Metadata;
  readonly transfer_data?: { readonly destination: string | { readonly id: string } } | null;
}

// The part of the Stripe client the entry page uses, so tests can pass a fake.
export interface WalletStripeApi {
  readonly customers: {
    create(params: Stripe.CustomerCreateParams): Promise<{ readonly id: string }>;
  };
  readonly paymentIntents: {
    create(params: Stripe.PaymentIntentCreateParams): Promise<{ readonly id: string; readonly client_secret: string | null }>;
    retrieve(paymentIntentId: string, params: Stripe.PaymentIntentRetrieveParams): Promise<WalletIntent>;
  };
}

export class StripeWalletPayments implements WalletPayments {
  readonly checkout: WebCheckout;
  readonly #stripe: WalletStripeApi;

  constructor(stripe: WalletStripeApi, publishableKey: string) {
    this.#stripe = stripe;
    this.checkout = { kind: 'stripe', publishableKey };
  }

  // The visitor has no account, so each payment gets its own customer: the card saved on it is what any amount beyond the hold is charged to (Q44).
  async prepare(request: WalletHoldRequest, language: SessionLinkLanguage): Promise<PreparedWalletHold> {
    try {
      const customer = await this.#stripe.customers.create({ metadata: { kind: WEB_ENTRY_KIND } });
      const intent = await this.#stripe.paymentIntents.create(walletIntentParameters(request, { customerId: customer.id, language }));
      return { paymentIntentId: intent.id, clientSecret: intent.client_secret };
    } catch (error) {
      throw new EntryRefusedError('PAYMENTS_UNAVAILABLE', { cause: error });
    }
  }

  async findAuthorized(paymentIntentId: string, expected: WalletHoldRequest): Promise<AuthorizedWalletHold | null> {
    const intent = await this.#retrieve(paymentIntentId);
    if (intent === null || !isAuthorizedFor(intent, expected)) {
      return null;
    }
    const customerId = idOf(intent.customer);
    return customerId === null ? null : { customerId, cardLast4: last4Of(intent.payment_method) };
  }

  // Throws when Stripe cannot answer: the caller logs it without the address.
  async contactOf(paymentIntentId: string): Promise<VisitorContact | null> {
    const intent = await this.#stripe.paymentIntents.retrieve(paymentIntentId, { expand: ['payment_method'] });
    const email = emailOf(intent.payment_method);
    if (intent.metadata['kind'] !== WEB_ENTRY_KIND || email === null) {
      return null;
    }
    return { email, language: intent.metadata['language'] === 'en' ? 'en' : 'fr' };
  }

  async #retrieve(paymentIntentId: string): Promise<WalletIntent | null> {
    try {
      return await this.#stripe.paymentIntents.retrieve(paymentIntentId, { expand: ['payment_method'] });
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === MISSING) {
        return null;
      }
      throw new EntryRefusedError('PAYMENTS_UNAVAILABLE', { cause: error });
    }
  }
}

// Apple Pay and Google Pay are cards to Stripe. Manual capture holds the cap; off_session keeps the card for the surplus (decision 027).
export interface WalletIntentOwner {
  readonly customerId: string;
  readonly language: SessionLinkLanguage;
}

export function walletIntentParameters(request: WalletHoldRequest, { customerId, language }: WalletIntentOwner): Stripe.PaymentIntentCreateParams {
  const parameters: Stripe.PaymentIntentCreateParams = {
    amount: request.amountCents,
    currency: CURRENCY,
    customer: customerId,
    allowed_payment_method_types: ['card'],
    capture_method: 'manual',
    setup_future_usage: 'off_session',
    metadata: { kind: WEB_ENTRY_KIND, gateId: request.gateId, language },
  };
  if (request.destinationAccountId === null) {
    return parameters;
  }
  return { ...parameters, transfer_data: { destination: request.destinationAccountId } };
}

// Every term the page could have tampered with is read back from Stripe, never from the request.
function isAuthorizedFor(intent: WalletIntent, expected: WalletHoldRequest): boolean {
  return (
    intent.status === AUTHORIZED &&
    intent.metadata['kind'] === WEB_ENTRY_KIND &&
    intent.metadata['gateId'] === expected.gateId &&
    intent.amount === expected.amountCents &&
    intent.currency === CURRENCY &&
    intent.capture_method === 'manual' &&
    intent.setup_future_usage === 'off_session' &&
    idOf(intent.transfer_data?.destination ?? null) === expected.destinationAccountId
  );
}

function idOf(reference: string | { readonly id: string } | null): string | null {
  if (reference === null) {
    return null;
  }
  return typeof reference === 'string' ? reference : reference.id;
}

function last4Of(paymentMethod: WalletIntent['payment_method']): string | null {
  if (paymentMethod === null || typeof paymentMethod === 'string') {
    return null;
  }
  return paymentMethod.card?.last4 ?? null;
}

function emailOf(paymentMethod: WalletIntent['payment_method']): string | null {
  if (paymentMethod === null || typeof paymentMethod === 'string') {
    return null;
  }
  const email = paymentMethod.billing_details?.email ?? null;
  return email === null || email === '' ? null : email;
}
