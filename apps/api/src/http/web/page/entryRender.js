/** @typedef {import('@palier/shared-types').AssignedSpot} AssignedSpot */
/** @typedef {import('@palier/shared-types').WebEntryQuoteResponse} WebEntryQuoteResponse */
/** @typedef {import('./entryText.js').Language} Language */
import { freeSpotsText, holdText, spotText, translate } from './entryText.js';

/**
 * @typedef {object} EntryPage
 * @property {HTMLElement} lotName
 * @property {HTMLElement} quote
 * @property {HTMLElement} availability
 * @property {HTMLElement} hold
 * @property {HTMLElement} payment
 * @property {HTMLElement} status
 * @property {HTMLElement} result
 * @property {HTMLElement} spotLine
 */

/**
 * @param {Document} document
 * @returns {EntryPage}
 */
export function findEntryPage(document) {
  /** @type {(id: string) => HTMLElement} */
  const byId = (id) => {
    const element = document.getElementById(id);
    if (element === null) {
      throw new Error(`The entry page has no #${id}.`);
    }
    return element;
  };
  return {
    lotName: byId('lot-name'),
    quote: byId('quote'),
    availability: byId('availability'),
    hold: byId('hold'),
    payment: byId('payment'),
    status: byId('status'),
    result: byId('result'),
    spotLine: byId('spot-line'),
  };
}

/**
 * Every [data-text] element and the title, in the browser's language.
 * @param {Document} document
 * @param {Language} language
 */
export function applyLanguage(document, language) {
  applyTexts(document, language, (key) => translate(language, /** @type {import('./entryText.js').TextKey} */ (key)));
}

/**
 * @param {Document} document
 * @param {Language} language
 * @param {(key: string) => string} textOf
 */
export function applyTexts(document, language, textOf) {
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll('[data-text]')) {
    element.textContent = textOf(element.getAttribute('data-text') ?? '');
  }
}

/**
 * A full lot shows « Complet » and offers no payment.
 * @param {EntryPage} page
 * @param {Language} language
 * @param {WebEntryQuoteResponse} quote
 */
export function renderQuote(page, language, quote) {
  const isFull = quote.freeSpotCount === 0;
  page.lotName.textContent = quote.lotName;
  page.availability.textContent = freeSpotsText(language, quote.freeSpotCount);
  page.availability.classList.toggle('is-full', isFull);
  page.hold.textContent = holdText(language, quote);
  page.hold.hidden = isFull;
  page.quote.hidden = false;
  page.payment.hidden = isFull;
}

/**
 * The QR or its lot cannot take an entry at all: the message takes the title's place.
 * @param {EntryPage} page
 * @param {string} message
 */
export function renderNoEntry(page, message) {
  page.lotName.textContent = message;
  page.quote.hidden = true;
  page.payment.hidden = true;
}

/**
 * The page can do nothing more: no payment is offered, the message says why.
 * @param {EntryPage} page
 * @param {string} message
 */
export function renderClosed(page, message) {
  page.payment.hidden = true;
  page.status.textContent = message;
  page.status.classList.add('is-refusal');
}

/**
 * @param {EntryPage} page
 * @param {string} message
 */
export function renderProgress(page, message) {
  page.status.textContent = message;
  page.status.classList.remove('is-refusal');
}

/**
 * @param {EntryPage} page
 * @param {Language} language
 * @param {AssignedSpot} spot
 */
export function renderAdmitted(page, language, spot) {
  page.quote.hidden = true;
  page.payment.hidden = true;
  page.status.textContent = '';
  page.spotLine.textContent = spotText(language, spot);
  page.result.hidden = false;
}
