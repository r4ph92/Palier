/** @typedef {import('./entryApi.js').ApiResponse} ApiResponse */

const SESSION_PAGE_PATH = '/session';

/**
 * #59: a texted link is /session#<token>. The token leaves the address and the history before it is sent anywhere,
 * so it is never shown, bookmarked or shared from this tab; null when the page was opened without one.
 * @param {Location} location
 * @param {History} history
 * @returns {string | null}
 */
export function takeLinkToken(location, history) {
  const token = location.hash.slice(1);
  if (token === '') {
    return null;
  }
  history.replaceState(null, '', SESSION_PAGE_PATH);
  return token;
}
