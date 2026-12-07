import { getJson } from './entryApi.js';
import { pickLanguage } from './entryText.js';
import { applySessionLanguage, findSessionPage, renderSession } from './sessionRender.js';

// The cookie is the only proof (Q45): the page's own address, and any spot number in it, is never sent.
const SESSION_URL = '/v1/web/session';
// The amount so far goes up by increments, and a pending receipt appears once Stripe takes the capture: a minute keeps either current.
const REFRESH_MILLISECONDS = 60 * 1000;

const language = pickLanguage(navigator.languages);
const page = findSessionPage(document);
const fetchFunction = window.fetch.bind(window);

applySessionLanguage(document, language);
await refresh();

async function refresh() {
  const shown = renderSession(page, language, await getJson(fetchFunction, SESSION_URL));
  if (shown === 'open' || shown === 'receipt-pending') {
    setTimeout(() => void refresh(), REFRESH_MILLISECONDS);
  }
}
