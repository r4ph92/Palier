/** @typedef {import('./entryApi.js').ApiResponse} ApiResponse */
/** @typedef {import('./entryText.js').Language} Language */
/** @typedef {import('./sessionText.js').SessionTextKey} SessionTextKey */
/** @typedef {{ form: HTMLFormElement, phone: HTMLInputElement, send: HTMLButtonElement, status: HTMLElement }} TextLinkForm */
/** @typedef {(body: { phone: string, language: Language }) => Promise<ApiResponse>} SendTextLink */
import { translateSession } from './sessionText.js';

const ACCEPTED = 202;
/** @type {Readonly<Record<string, SessionTextKey>>} */
const REFUSAL_TEXTS = { INVALID_PHONE: 'INVALID_PHONE', TOO_MANY_TEXTS: 'TOO_MANY_TEXTS' };

/**
 * @param {Document} document
 * @returns {TextLinkForm}
 */
export function findTextLinkForm(document) {
  const form = document.getElementById('text-link');
  const phone = document.getElementById('phone');
  const send = document.getElementById('text-link-send');
  const status = document.getElementById('text-link-status');
  if (!(form instanceof HTMLFormElement) || !(phone instanceof HTMLInputElement) || !(send instanceof HTMLButtonElement) || status === null) {
    throw new Error('The session page has no text link form.');
  }
  return { form, phone, send, status };
}

/**
 * #59: the number goes to the API once and the field is emptied once the text left; the page keeps it nowhere.
 * @param {TextLinkForm} textLink
 * @param {Language} language
 * @param {SendTextLink} sendTextLink
 */
export function bindTextLinkForm(textLink, language, sendTextLink) {
  textLink.form.addEventListener('submit', (event) => {
    event.preventDefault();
    void submitTextLink(textLink, language, sendTextLink);
  });
}

/**
 * @param {TextLinkForm} textLink
 * @param {Language} language
 * @param {SendTextLink} sendTextLink
 */
export async function submitTextLink(textLink, language, sendTextLink) {
  textLink.send.disabled = true;
  showStatus(textLink, translateSession(language, 'textLinkSending'), false);
  const response = await sendTextLink({ phone: textLink.phone.value, language });
  textLink.send.disabled = false;
  if (response.status === ACCEPTED) {
    textLink.phone.value = '';
    textLink.phone.removeAttribute('aria-invalid');
    showStatus(textLink, translateSession(language, 'textLinkSent'), false);
    return;
  }
  showRefusal(textLink, language, response);
}

/**
 * @param {TextLinkForm} textLink
 * @param {Language} language
 * @param {ApiResponse} response
 */
function showRefusal(textLink, language, response) {
  const refusal = REFUSAL_TEXTS[String(response.body['error'])];
  textLink.phone.setAttribute('aria-invalid', String(refusal === 'INVALID_PHONE'));
  showStatus(textLink, translateSession(language, refusal ?? 'textLinkFailed'), true);
}

/**
 * @param {TextLinkForm} textLink
 * @param {string} message
 * @param {boolean} isRefusal
 */
function showStatus(textLink, message, isRefusal) {
  textLink.status.textContent = message;
  textLink.status.classList.toggle('is-refusal', isRefusal);
}
