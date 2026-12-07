/** @typedef {import('@palier/shared-types').WebOpenSession} WebOpenSession */
/** @typedef {import('@palier/shared-types').WebSessionReceipt} WebSessionReceipt */
/** @typedef {import('@palier/shared-types').WebSessionView} WebSessionView */
/** @typedef {import('./entryApi.js').ApiResponse} ApiResponse */
/** @typedef {import('./entryText.js').Language} Language */
/** @typedef {import('./sessionText.js').SessionTextKey} SessionTextKey */
import { UNREACHABLE } from './entryApi.js';
import { applyTexts } from './entryRender.js';
import { formatMoney, spotText } from './entryText.js';
import { dateTimeText, durationText, translateSession } from './sessionText.js';

const OK = 200;
const WALLET_PASS_URL = '/v1/web/session/pass';
/** @type {Readonly<Record<string, SessionTextKey>>} */
const WALLET_PASS_LABELS = { test: 'walletPassTest', signed: 'walletPassAdd' };

/** @typedef {Record<'heading' | 'hint' | 'open' | 'textLink' | 'walletPassRow' | 'walletPass' | 'spotLine' | 'enteredAt' | 'elapsed' | 'amount' | 'dailyCap' | 'receipt' | 'receiptEnteredAt' | 'receiptExitedAt' | 'receiptDuration' | 'receiptTotal' | 'receiptCardRow' | 'receiptCard' | 'receiptUnpaid' | 'appOffer', HTMLElement>} SessionPage */

const ELEMENT_IDS = {
  heading: 'heading',
  hint: 'hint',
  open: 'open',
  textLink: 'text-link',
  walletPassRow: 'wallet-pass-row',
  walletPass: 'wallet-pass',
  spotLine: 'spot-line',
  enteredAt: 'entered-at',
  elapsed: 'elapsed',
  amount: 'amount',
  dailyCap: 'daily-cap',
  receipt: 'receipt',
  receiptEnteredAt: 'receipt-entered-at',
  receiptExitedAt: 'receipt-exited-at',
  receiptDuration: 'receipt-duration',
  receiptTotal: 'receipt-total',
  receiptCardRow: 'receipt-card-row',
  receiptCard: 'receipt-card',
  receiptUnpaid: 'receipt-unpaid',
  appOffer: 'app-offer',
};

/**
 * @param {Document} document
 * @returns {SessionPage}
 */
export function findSessionPage(document) {
  const entries = Object.entries(ELEMENT_IDS).map(([name, id]) => {
    const element = document.getElementById(id);
    if (element === null) {
      throw new Error(`The session page has no #${id}.`);
    }
    return [name, element];
  });
  return /** @type {SessionPage} */ (Object.fromEntries(entries));
}

/**
 * @param {Document} document
 * @param {Language} language
 */
export function applySessionLanguage(document, language) {
  applyTexts(document, language, (key) => translateSession(language, /** @type {SessionTextKey} */ (key)));
}

/**
 * Anything but a session read from this browser's cookie says « Session introuvable » and shows nothing else.
 * The text form shows only when the API offers it: an entered session, still open, on a server that delivers texts (#59).
 * Each block's visibility is set once, so the minute's refresh never hides the field the visitor is typing in.
 * @param {SessionPage} page
 * @param {Language} language
 * @param {ApiResponse} response
 * @returns {WebSessionView['kind'] | 'not-found' | 'unreachable'}
 */
export function renderSession(page, language, response) {
  const shown = shownKindOf(response);
  page.open.hidden = shown !== 'open';
  page.receipt.hidden = shown !== 'receipt';
  page.textLink.hidden = shown !== 'open' || response.body['textLink'] !== true;
  renderWalletPass(page, language, shown === 'open' ? response.body['walletPass'] : 'none');
  // #57: a visitor who just left without the app learns what the app would have spared them.
  page.appOffer.hidden = shown !== 'receipt' && shown !== 'receipt-pending';
  if (shown === 'unreachable' || shown === 'not-found') {
    showProblem(page, language, shown);
    return shown;
  }
  renderView(page, language, /** @type {WebSessionView} */ (response.body['session']));
  return shown;
}

/**
 * #60: the API offers the pass only on an iPhone, for an entered session still open, with a signer; the development one says « (test) ».
 * @param {SessionPage} page
 * @param {Language} language
 * @param {unknown} offer
 */
function renderWalletPass(page, language, offer) {
  const label = WALLET_PASS_LABELS[String(offer)];
  page.walletPassRow.hidden = label === undefined;
  if (label === undefined) {
    return;
  }
  page.walletPass.textContent = translateSession(language, label);
  page.walletPass.setAttribute('href', `${WALLET_PASS_URL}?language=${language}`);
}

/**
 * @param {SessionPage} page
 * @param {Language} language
 * @param {'not-found' | 'unreachable'} problem
 */
function showProblem(page, language, problem) {
  if (problem === 'unreachable') {
    showMessage(page, translateSession(language, 'unreachable'), null);
    return;
  }
  showMessage(page, translateSession(language, 'notFound'), translateSession(language, 'notFoundHint'));
}

/**
 * @param {ApiResponse} response
 * @returns {WebSessionView['kind'] | 'not-found' | 'unreachable'}
 */
function shownKindOf(response) {
  if (response.status === UNREACHABLE) {
    return 'unreachable';
  }
  if (response.status !== OK) {
    return 'not-found';
  }
  return /** @type {WebSessionView} */ (response.body['session']).kind;
}

/**
 * @param {SessionPage} page
 * @param {Language} language
 * @param {WebSessionView} session
 */
function renderView(page, language, session) {
  if (session.kind === 'open') {
    renderOpen(page, language, session);
    return;
  }
  if (session.kind === 'receipt') {
    renderReceipt(page, language, session);
    return;
  }
  if (session.kind === 'receipt-pending') {
    showMessage(page, translateSession(language, 'receiptPending'), session.lotName);
    return;
  }
  showMessage(page, translateSession(language, 'ended'), translateSession(language, 'endedHint', { lot: session.lotName }));
}

/**
 * @param {SessionPage} page
 * @param {Language} language
 * @param {WebOpenSession} session
 */
function renderOpen(page, language, session) {
  showMessage(page, session.lotName, null);
  page.spotLine.textContent = spotText(language, session.spot);
  page.enteredAt.textContent = dateTimeText(language, session.enteredAt);
  page.elapsed.textContent = durationText(language, session.elapsedMinutes);
  page.amount.textContent = formatMoney(session.amountCents, language);
  page.dailyCap.textContent = translateSession(language, 'dailyCap', { cap: formatMoney(session.dailyCapCents, language) });
}

/**
 * @param {SessionPage} page
 * @param {Language} language
 * @param {WebSessionReceipt} receipt
 */
function renderReceipt(page, language, receipt) {
  showMessage(page, receipt.lotName, null);
  page.receiptEnteredAt.textContent = dateTimeText(language, receipt.enteredAt);
  page.receiptExitedAt.textContent = dateTimeText(language, receipt.exitedAt);
  page.receiptDuration.textContent = durationText(language, receipt.durationMinutes);
  page.receiptTotal.textContent = formatMoney(receipt.totalCents, language);
  page.receiptCardRow.hidden = receipt.cardLast4 === null;
  page.receiptCard.textContent = receipt.cardLast4 === null ? '' : translateSession(language, 'cardNumber', { last4: receipt.cardLast4 });
  page.receiptUnpaid.hidden = receipt.unpaidCents === 0;
  page.receiptUnpaid.textContent = translateSession(language, 'unpaid', { amount: formatMoney(receipt.unpaidCents, language) });
}

/**
 * @param {SessionPage} page
 * @param {string} heading
 * @param {string | null} hint
 */
function showMessage(page, heading, hint) {
  page.heading.textContent = heading;
  page.hint.textContent = hint ?? '';
  page.hint.hidden = hint === null;
}
