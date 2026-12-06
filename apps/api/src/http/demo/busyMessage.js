/** @typedef {import('./consoleText.js').ConsoleMessage} ConsoleMessage */
/** @typedef {import('./consoleText.js').TextKey} TextKey */

export const SENDING_MESSAGE = { key: /** @type {TextKey} */ ('sending'), isError: false, tone: /** @type {const} */ ('muted') };
const REPLAYING_MESSAGE = { key: /** @type {TextKey} */ ('replaying'), isError: false, tone: /** @type {const} */ ('muted') };

/**
 * Going offline only identifies the gate, so it says "sending"; leaving offline mode replays the queue.
 * @param {{ kind: string }} connection
 * @returns {ConsoleMessage}
 */
export function busyMessageForToggle(connection) {
  return connection.kind === 'online' ? SENDING_MESSAGE : REPLAYING_MESSAGE;
}

/**
 * A result written while the request ran stays; only the busy message gives way.
 * @param {ConsoleMessage | null} message
 * @returns {ConsoleMessage | null}
 */
export function withoutBusyMessage(message) {
  const isBusy = message !== null && 'key' in message && (message.key === 'sending' || message.key === 'replaying');
  return isBusy ? null : message;
}
