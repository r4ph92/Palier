/**
 * Sends with the key the field holds now, and says whether the field holds another one when the answer comes.
 * An answer for a key the field no longer holds says nothing about the gate now shown.
 * @template Outcome
 * @param {{ deviceKey: string }} state
 * @param {(deviceKey: string) => Promise<Outcome>} send
 * @returns {Promise<{ outcome: Outcome, isStale: boolean }>}
 */
export async function sendForCurrentKey(state, send) {
  const sentKey = state.deviceKey;
  const outcome = await send(sentKey);
  return { outcome, isStale: sentKey !== state.deviceKey };
}
