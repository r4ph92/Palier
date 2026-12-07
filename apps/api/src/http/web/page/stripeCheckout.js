/** @typedef {import('@palier/shared-types').WebEntryQuoteResponse} WebEntryQuoteResponse */
/** @typedef {import('./entryFlow.js').Checkout} Checkout */
/** @typedef {import('./entryFlow.js').PaymentOutcome} PaymentOutcome */
/** @typedef {import('./entryText.js').Language} Language */
/** @typedef {{ readonly message?: string } | undefined} StripeError */
/**
 * @typedef {object} StripeElement
 * @property {(container: HTMLElement) => void} mount
 * @property {(event: string, handler: (event: Record<string, unknown>) => void) => void} on
 */
/**
 * @typedef {object} StripeElements
 * @property {(type: string, options: object) => StripeElement} create
 * @property {() => Promise<{ error?: StripeError }>} submit
 */
/**
 * The part of Stripe.js the page uses.
 * @typedef {object} StripeClient
 * @property {(options: object) => StripeElements} elements
 * @property {(options: object) => Promise<{ error?: StripeError }>} confirmPayment
 */
/** @typedef {(publishableKey: string, options: object) => StripeClient} StripeConstructor */

// Stripe.js is only ever loaded from Stripe, never bundled (PCI); the page's CSP allows this origin.
const STRIPE_SCRIPT = 'https://js.stripe.com/v3/';
// Apple Pay and Google Pay only: the other wallets Stripe can offer are not cards held for later off-session charges.
const WALLETS_ONLY = { paymentMethods: { applePay: 'auto', googlePay: 'auto', link: 'never', paypal: 'never', amazonPay: 'never', klarna: 'never' } };
const CARD_ONLY = { wallets: { applePay: 'never', googlePay: 'never' } };
// #58: the wallet shares the address the link and the receipt go to. Asking for it turns Stripe's billing address off unless kept explicitly.
export const WALLET_DETAILS = { emailRequired: true, billingAddressRequired: true };

/**
 * The same terms as the intent the API creates: Elements refuses to confirm an intent whose terms differ (decision 054).
 * @param {WebEntryQuoteResponse} quote
 * @param {Language} language
 */
export function elementsOptions(quote, language) {
  return {
    mode: 'payment',
    amount: quote.holdCents,
    currency: 'cad',
    captureMethod: 'manual',
    setupFutureUsage: 'off_session',
    paymentMethodTypes: ['card'],
    locale: language,
    appearance: { variables: { borderRadius: '0px', fontFamily: 'Archivo, system-ui, sans-serif' } },
  };
}

/**
 * @param {Document} document
 * @param {string} publishableKey
 * @param {Language} language
 * @returns {Promise<StripeClient>}
 */
export function loadStripe(document, publishableKey, language) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = STRIPE_SCRIPT;
    script.addEventListener('load', () => {
      const stripeConstructor = /** @type {{ Stripe?: StripeConstructor }} */ (/** @type {unknown} */ (window)).Stripe;
      if (stripeConstructor === undefined) {
        reject(new Error('Stripe.js loaded without Stripe.'));
        return;
      }
      resolve(stripeConstructor(publishableKey, { locale: language }));
    });
    script.addEventListener('error', () => reject(new Error('Stripe.js could not be loaded.')));
    document.head.append(script);
  });
}

/**
 * @typedef {object} StripeMount
 * @property {StripeClient} stripe
 * @property {WebEntryQuoteResponse} quote
 * @property {Language} language
 * @property {HTMLElement} walletContainer
 * @property {HTMLFormElement} cardForm
 * @property {HTMLElement} cardContainer
 * @property {(checkout: Checkout) => Promise<PaymentOutcome>} pay
 */

/**
 * Apple Pay or Google Pay when the browser offers one; the card form otherwise.
 * @param {StripeMount} mount
 */
export function mountStripeCheckout({ stripe, quote, language, walletContainer, cardForm, cardContainer, pay }) {
  const elements = stripe.elements(elementsOptions(quote, language));
  const wallet = elements.create('expressCheckout', WALLETS_ONLY);
  wallet.on('ready', (event) => {
    if (event['availablePaymentMethods'] === undefined) {
      elements.create('payment', CARD_ONLY).mount(cardContainer);
      cardForm.hidden = false;
    }
  });
  wallet.on('click', (event) => callIfFunction(event['resolve'], WALLET_DETAILS));
  wallet.on('confirm', (event) => {
    const abandon = () => callIfFunction(event['paymentFailed'], { reason: 'fail' });
    void pay(checkoutOf(stripe, elements, { abandon, email: walletEmailOf(event) }));
  });
  wallet.mount(walletContainer);
  cardForm.addEventListener('submit', (event) => {
    event.preventDefault();
    void pay(checkoutOf(stripe, elements, { abandon: () => {}, email: cardEmailOf(cardForm) }));
  });
}

/**
 * @typedef {object} CheckoutChoice
 * @property {() => void} abandon
 * @property {string | null} email the address the visitor shared, or null
 */

/**
 * @param {StripeClient} stripe
 * @param {StripeElements} elements
 * @param {CheckoutChoice} choice
 * @returns {Checkout}
 */
function checkoutOf(stripe, elements, { abandon, email }) {
  return {
    submit: async () => messageOf((await elements.submit()).error),
    confirm: async (clientSecret) =>
      messageOf((await stripe.confirmPayment({ elements, clientSecret, redirect: 'if_required', confirmParams: confirmParamsOf(email) })).error),
    abandon,
  };
}

/**
 * The address goes on the payment method's billing details, where the API reads it at each email and nowhere else (decision 062).
 * Stripe may copy a wallet's address there by itself; passing it again costs nothing.
 * @param {string | null} email
 */
export function confirmParamsOf(email) {
  const returnUrl = { return_url: window.location.href };
  return email === null ? returnUrl : { ...returnUrl, payment_method_data: { billing_details: { email } } };
}

/**
 * @param {Record<string, unknown>} event
 * @returns {string | null}
 */
export function walletEmailOf(event) {
  const billingDetails = /** @type {{ email?: unknown } | undefined} */ (event['billingDetails']);
  return typeof billingDetails?.email === 'string' && billingDetails.email !== '' ? billingDetails.email : null;
}

/**
 * The card form's optional field; blank shares nothing.
 * @param {HTMLFormElement} cardForm
 * @returns {string | null}
 */
export function cardEmailOf(cardForm) {
  const input = cardForm.querySelector('input[type="email"]');
  const email = input instanceof HTMLInputElement ? input.value.trim() : '';
  return email === '' ? null : email;
}

/**
 * @param {StripeError} error
 * @returns {string | null}
 */
function messageOf(error) {
  return error === undefined ? null : (error.message ?? '');
}

/**
 * @param {unknown} candidate
 * @param {unknown[]} values
 */
function callIfFunction(candidate, ...values) {
  if (typeof candidate === 'function') {
    candidate(...values);
  }
}
