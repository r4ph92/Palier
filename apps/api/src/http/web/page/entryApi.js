/** @typedef {{ status: number, body: Record<string, unknown> }} ApiResponse */
/**
 * @typedef {object} EntryApi
 * @property {(qrContent: string) => Promise<ApiResponse>} quote
 * @property {(qrContent: string, language: 'fr' | 'en') => Promise<ApiResponse>} prepare
 * @property {(qrContent: string, paymentIntentId: string) => Promise<ApiResponse>} enter
 * @property {(qrContent: string) => Promise<ApiResponse>} leave
 */

// Status 0: the request never got an answer (no network, server down).
export const UNREACHABLE = 0;

/**
 * @param {typeof fetch} fetchFunction
 * @returns {EntryApi}
 */
export function createEntryApi(fetchFunction) {
  return {
    quote: (qrContent) => postJson(fetchFunction, '/v1/web/entries/quote', { qrContent }),
    prepare: (qrContent, language) => postJson(fetchFunction, '/v1/web/entries/payment', { qrContent, language }),
    enter: (qrContent, paymentIntentId) => postJson(fetchFunction, '/v1/web/entries', { qrContent, paymentIntentId }),
    leave: (qrContent) => postJson(fetchFunction, '/v1/web/exits', { qrContent }),
  };
}

/**
 * @param {typeof fetch} fetchFunction
 * @param {string} url
 * @param {object} body
 * @returns {Promise<ApiResponse>}
 */
export async function postJson(fetchFunction, url, body) {
  try {
    const response = await fetchFunction(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: await bodyOf(response) };
  } catch {
    return { status: UNREACHABLE, body: {} };
  }
}

/**
 * Same-origin, so the browser sends the cookies of the URL's path.
 * @param {typeof fetch} fetchFunction
 * @param {string} url
 * @returns {Promise<ApiResponse>}
 */
export async function getJson(fetchFunction, url) {
  try {
    const response = await fetchFunction(url, { headers: { accept: 'application/json' } });
    return { status: response.status, body: await bodyOf(response) };
  } catch {
    return { status: UNREACHABLE, body: {} };
  }
}

/**
 * @param {Response} response
 * @returns {Promise<Record<string, unknown>>}
 */
async function bodyOf(response) {
  try {
    const body = await response.json();
    return typeof body === 'object' && body !== null ? body : {};
  } catch {
    return {};
  }
}
