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

/** @typedef {Record<'heading' | 'hint' | 'open' | 'spotLine' | 'enteredAt' | 'elapsed' | 'amount' | 'dailyCap' | 'receipt' | 'receiptEnteredAt' | 'receiptExitedAt' | 'receiptDuration' | 'receiptTotal' | 'receiptCardRow' | 'receiptCard' | 'receiptUnpaid' | 'appOffer', HTMLElement>} SessionPage */

const ELEMENT_IDS = {
  heading: 'heading',
  hint: 'hint',
  open: 'open',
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
 * @param {SessionPage} page
 * @param {Language} language
 * @param {ApiResponse} response
 * @returns {WebSessionView['kind'] | 'not-found' | 'unreachable'}
 */
export function renderSession(page, language, response) {
  page.open.hidden = true;
  page.receipt.hidden = true;
  page.appOffer.hidden = true;
  if (response.status === UNREACHABLE) {
    showMessage(page, translateSession(language, 'unreachable'), null);
    return 'unreachable';
  }
  if (response.status !== OK) {
    showMessage(page, translateSession(language, 'notFound'), translateSession(language, 'notFoundHint'));
    return 'not-found';
  }
  const session = /** @type {WebSessionView} */ (response.body['session']);
  renderView(page, language, session);
  return session.kind;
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
    page.appOffer.hidden = false;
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
  page.open.hidden = false;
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
  page.receipt.hidden = false;
  // #57: a visitor who just left without the app learns what the app would have spared them.
  page.appOffer.hidden = false;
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
