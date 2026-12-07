/** @typedef {{ status: number, body: Record<string, unknown> }} ApiResponse */
/**
 * @typedef {object} EntryApi
 * @property {(qrContent: string) => Promise<ApiResponse>} quote
 * @property {(qrContent: string) => Promise<ApiResponse>} prepare
 * @property {(qrContent: string, paymentIntentId: string) => Promise<ApiResponse>} enter
 */

// Status 0: the request never got an answer (no network, server down).
export const UNREACHABLE = 0;

/**
 * @param {typeof fetch} fetchFunction
 * @returns {EntryApi}
 */
export function createEntryApi(fetchFunction) {
  /** @type {(url: string, body: object) => Promise<ApiResponse>} */
  const postJson = async (url, body) => {
    try {
      const response = await fetchFunction(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      return { status: response.status, body: await bodyOf(response) };
    } catch {
      return { status: UNREACHABLE, body: {} };
    }
  };
  return {
    quote: (qrContent) => postJson('/v1/web/entries/quote', { qrContent }),
    prepare: (qrContent) => postJson('/v1/web/entries/payment', { qrContent }),
    enter: (qrContent, paymentIntentId) => postJson('/v1/web/entries', { qrContent, paymentIntentId }),
  };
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
