import { getJson, postJson } from './entryApi.js';
import { pickLanguage } from './entryText.js';
import { takeLinkToken } from './sessionClaim.js';
import { applySessionLanguage, findSessionPage, renderSession } from './sessionRender.js';
import { bindTextLinkForm, findTextLinkForm } from './sessionTextLink.js';

// The cookie is the only proof (Q45): the page's own address, and any spot number in it, is never sent.
const SESSION_URL = '/v1/web/session';
const CLAIM_URL = '/v1/web/session/claim';
const TEXT_LINK_URL = '/v1/web/session/link-text';
const CLAIMED = 204;
// The amount so far goes up by increments, and a pending receipt appears once Stripe takes the capture: a minute keeps either current.
const REFRESH_MILLISECONDS = 60 * 1000;

const language = pickLanguage(navigator.languages);
const page = findSessionPage(document);
const fetchFunction = window.fetch.bind(window);

applySessionLanguage(document, language);
bindTextLinkForm(findTextLinkForm(document), language, (body) => postJson(fetchFunction, TEXT_LINK_URL, body));
if (await claimLinkToken()) {
  await refresh();
}

// The fragment is the one part of a link no server sees: the page hands its token to the API, which sets the cookie.
async function claimLinkToken() {
  const token = takeLinkToken(window.location, window.history);
  if (token === null) {
    return true;
  }
  const claimed = await postJson(fetchFunction, CLAIM_URL, { token });
  if (claimed.status !== CLAIMED) {
    renderSession(page, language, claimed);
  }
  return claimed.status === CLAIMED;
}

async function refresh() {
  const shown = renderSession(page, language, await getJson(fetchFunction, SESSION_URL));
  if (shown === 'open' || shown === 'receipt-pending') {
    setTimeout(() => void refresh(), REFRESH_MILLISECONDS);
  }
}
