/** @typedef {import('./entryApi.js').ApiResponse} ApiResponse */
/** @typedef {import('./entryApi.js').EntryApi} EntryApi */
/** @typedef {import('./entryRender.js').EntryPage} EntryPage */
/** @typedef {import('./entryText.js').Language} Language */
/**
 * What takes the payment in the browser. Each step answers an error message to show, or null.
 * @typedef {object} Checkout
 * @property {() => Promise<string | null>} submit
 * @property {(clientSecret: string | null) => Promise<string | null>} confirm
 * @property {() => void} abandon closes an open wallet sheet when the page gives up before confirming
 */
/** @typedef {'admitted' | 'retry' | 'closed'} PaymentOutcome */
import { UNREACHABLE } from './entryApi.js';
import { renderAdmitted, renderClosed, renderNoEntry, renderProgress } from './entryRender.js';
import { refusalText, translate } from './entryText.js';

// The page this browser's cookie finds its session on (#56).
export const SESSION_PAGE_PATH = '/session';
const OK = 200;
const CREATED = 201;
// The admission replays a payment it already took, so an entry whose answer was lost is sent again.
const ENTRY_ATTEMPTS = 3;
const RETRY_DELAY_MILLISECONDS = 1000;
// Refusals that may pass a moment later: the payment stays offered.
const RETRYABLE = new Set(['PAYMENTS_UNAVAILABLE', 'TOO_MANY_ENTRIES']);

/**
 * @typedef {object} PaymentRun
 * @property {EntryApi} api
 * @property {string} qrContent
 * @property {Checkout} checkout
 * @property {EntryPage} page
 * @property {Language} language
 * @property {(milliseconds: number) => Promise<void>} [wait]
 */

/**
 * Scanned again while parked here: the session shows instead of a second payment.
 * @param {Pick<import('@palier/shared-types').WebEntryQuoteResponse, 'openSessionHere'>} quote
 * @param {(path: string) => void} navigate
 * @returns {boolean} true when the page left for the session
 */
export function openSessionInstead(quote, navigate) {
  if (!quote.openSessionHere) {
    return false;
  }
  navigate(SESSION_PAGE_PATH);
  return true;
}

/**
 * @typedef {object} ExitRun
 * @property {EntryApi} api
 * @property {string} qrContent
 * @property {EntryPage} page
 * @property {Language} language
 * @property {(path: string) => void} navigate
 */

/**
 * #57: every terminal's QR opens this page; an exit's makes the quote answer NOT_AN_ENTRY_GATE, and this browser's session leaves.
 * The session page then shows the receipt, or that it will follow.
 * @param {ApiResponse} quoted
 * @param {ExitRun} run
 * @returns {Promise<boolean>} true when the QR was an exit's, whatever the exit answered
 */
export async function leaveInstead(quoted, run) {
  if (quoted.body['error'] !== 'NOT_AN_ENTRY_GATE') {
    return false;
  }
  renderNoEntry(run.page, translate(run.language, 'leaving'));
  const left = await run.api.leave(run.qrContent);
  if (left.status === OK) {
    run.navigate(SESSION_PAGE_PATH);
    return true;
  }
  renderNoEntry(run.page, left.status === UNREACHABLE ? translate(run.language, 'unreachable') : refusalText(run.language, left.body));
  return true;
}

/**
 * Authorize in the browser, then ask for the spot: the API assigns nothing before the card is held (Q44).
 * @param {PaymentRun} run
 * @returns {Promise<PaymentOutcome>}
 */
export async function payAndEnter(run) {
  renderProgress(run.page, translate(run.language, 'paying'));
  const submitError = await run.checkout.submit();
  if (submitError !== null) {
    return retryWith(run, submitError);
  }
  const prepared = await run.api.prepare(run.qrContent, run.language);
  if (prepared.status !== OK) {
    run.checkout.abandon();
    return refuse(run, prepared);
  }
  const confirmError = await run.checkout.confirm(stringOrNull(prepared.body['clientSecret']));
  if (confirmError !== null) {
    return retryWith(run, confirmError);
  }
  renderProgress(run.page, translate(run.language, 'entering'));
  return enter(run, String(prepared.body['paymentIntentId']));
}

/**
 * @param {PaymentRun} run
 * @param {string} paymentIntentId
 * @returns {Promise<PaymentOutcome>}
 */
async function enter(run, paymentIntentId) {
  const wait = run.wait ?? ((milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)));
  let entered = await run.api.enter(run.qrContent, paymentIntentId);
  for (let attempt = 1; attempt < ENTRY_ATTEMPTS && entered.status === UNREACHABLE; attempt += 1) {
    await wait(RETRY_DELAY_MILLISECONDS);
    entered = await run.api.enter(run.qrContent, paymentIntentId);
  }
  if (entered.status !== CREATED) {
    // The card may be held by now: paying again could hold it twice, so the page offers nothing more.
    const message = entered.status === UNREACHABLE ? translate(run.language, 'unreachable') : refusalText(run.language, entered.body);
    renderClosed(run.page, message);
    return 'closed';
  }
  const spot = /** @type {import('@palier/shared-types').AssignedSpot} */ (entered.body['spot']);
  renderAdmitted(run.page, run.language, spot);
  return 'admitted';
}

/**
 * Before any money is held: a refusal that may pass later keeps the payment offered.
 * @param {PaymentRun} run
 * @param {ApiResponse} response
 * @returns {PaymentOutcome}
 */
function refuse(run, response) {
  if (response.status === UNREACHABLE) {
    return retryWith(run, translate(run.language, 'unreachable'));
  }
  const message = refusalText(run.language, response.body);
  if (RETRYABLE.has(String(response.body['error']))) {
    return retryWith(run, message);
  }
  renderClosed(run.page, message);
  return 'closed';
}

/**
 * @param {PaymentRun} run
 * @param {string} message
 * @returns {PaymentOutcome}
 */
function retryWith(run, message) {
  renderProgress(run.page, message);
  return 'retry';
}

/**
 * @param {unknown} value
 * @returns {string | null}
 */
function stringOrNull(value) {
  return typeof value === 'string' ? value : null;
}
