/** @typedef {import('@palier/shared-types').WebEntryQuoteResponse} WebEntryQuoteResponse */
/** @typedef {import('./entryFlow.js').Checkout} Checkout */
/** @typedef {import('./entryFlow.js').PaymentOutcome} PaymentOutcome */
/** @typedef {import('./entryRender.js').EntryPage} EntryPage */
/** @typedef {import('./entryText.js').Language} Language */
import { createEntryApi, UNREACHABLE } from './entryApi.js';
import { leaveInstead, openSessionInstead, payAndEnter } from './entryFlow.js';
import { applyLanguage, findEntryPage, renderNoEntry, renderQuote } from './entryRender.js';
import { loadStripe, mountStripeCheckout } from './stripeCheckout.js';
import { pickLanguage, refusalText, translate } from './entryText.js';

const QR_PATH = '/q/';
// The simulation has nothing to confirm in the browser: the API counts its prepared hold as authorized.
const SIMULATED_CHECKOUT = { submit: async () => null, confirm: async () => null, abandon: () => {} };

const language = pickLanguage(navigator.languages);
const page = findEntryPage(document);
const api = createEntryApi(window.fetch.bind(window));
const qrContent = decodeURIComponent(window.location.pathname.slice(QR_PATH.length));

applyLanguage(document, language);
void start();

async function start() {
  const quoted = await api.quote(qrContent);
  if (await leaveInstead(quoted, { api, qrContent, page, language, navigate: (path) => window.location.replace(path) })) {
    return;
  }
  if (quoted.status !== 200) {
    renderNoEntry(page, quoted.status === UNREACHABLE ? translate(language, 'unreachable') : refusalText(language, quoted.body));
    return;
  }
  const quote = /** @type {WebEntryQuoteResponse} */ (/** @type {unknown} */ (quoted.body));
  if (openSessionInstead(quote, (path) => window.location.replace(path))) {
    return;
  }
  renderQuote(page, language, quote);
  if (quote.freeSpotCount > 0) {
    await offerPayment(quote);
  }
}

/**
 * @param {WebEntryQuoteResponse} quote
 */
async function offerPayment(quote) {
  if (quote.checkout.kind === 'simulated') {
    const button = elementById('simulated-pay');
    button.hidden = false;
    button.addEventListener('click', () => void pay(SIMULATED_CHECKOUT));
    return;
  }
  try {
    const stripe = await loadStripe(document, quote.checkout.publishableKey, language);
    const cardForm = /** @type {HTMLFormElement} */ (elementById('card-form'));
    mountStripeCheckout({ stripe, quote, language, walletContainer: elementById('wallet'), cardForm, cardContainer: elementById('card'), pay });
  } catch {
    renderNoEntry(page, translate(language, 'PAYMENTS_UNAVAILABLE'));
  }
}

let isPaying = false;

/**
 * One payment at a time: a second tap while the first runs would hold the card twice.
 * @param {Checkout} checkout
 * @returns {Promise<PaymentOutcome>}
 */
async function pay(checkout) {
  if (isPaying) {
    checkout.abandon();
    return 'retry';
  }
  isPaying = true;
  setPayButtonsDisabled(true);
  const outcome = await payAndEnter({ api, qrContent, checkout, page, language });
  isPaying = false;
  setPayButtonsDisabled(outcome !== 'retry');
  return outcome;
}

/**
 * @param {boolean} disabled
 */
function setPayButtonsDisabled(disabled) {
  for (const id of ['card-pay', 'simulated-pay']) {
    const button = /** @type {HTMLButtonElement} */ (elementById(id));
    button.disabled = disabled;
  }
}

/**
 * @param {string} id
 * @returns {HTMLElement}
 */
function elementById(id) {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`The entry page has no #${id}.`);
  }
  return element;
}
