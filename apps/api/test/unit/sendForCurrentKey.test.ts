import type { GateIdentity, GatePassageResponse } from '@palier/shared-types';
import { describe, expect, it } from 'vitest';
import { messageText, type ConsoleMessage } from '../../src/http/demo/consoleText.js';
import { createGateApi } from '../../src/http/demo/gateApi.js';
import { pressLoop } from '../../src/http/demo/loopPress.js';
import { applyPressOutcome } from '../../src/http/demo/pressOutcome.js';
import { sendForCurrentKey } from '../../src/http/demo/sendForCurrentKey.js';

const ENTREE_KEY = 'gkXGrHor9PJGFGYu4xrNZ5nMkid18rTHXBmuCuI63as';
const SORTIE_KEY = 'Vlsp0SpmrjrASkf5BViukfAHhaqATVEuKnksWh1tcOw';
const entreeDemo: GateIdentity = { id: 'gate-701', name: 'Entrée Démo', kind: 'ENTRY', lotName: 'Parking Démo' };
const countedEntry = { gateId: 'gate-701', lotId: 'lot-201', kind: 'ENTRY', closedAt: '2026-11-17T21:05:00.000Z', vehicleCount: 3 } as GatePassageResponse;

describe('sendForCurrentKey', () => {
  it('hands the key the field holds to the send and reports the answer as current when the key did not change', async () => {
    const state = { deviceKey: ENTREE_KEY };

    const result = await sendForCurrentKey(state, (deviceKey) => Promise.resolve(`answer for ${deviceKey}`));

    expect(result).toEqual({ outcome: `answer for ${ENTREE_KEY}`, isStale: false });
  });

  it('reports the answer as stale when the key changed during the request', async () => {
    const state = { deviceKey: ENTREE_KEY };

    const result = await sendForCurrentKey(state, (deviceKey) => {
      state.deviceKey = SORTIE_KEY;
      return Promise.resolve(deviceKey);
    });

    expect(result).toEqual({ outcome: ENTREE_KEY, isStale: true });
  });

  it('reports the answer as current when the key was changed and pasted back', async () => {
    const state = { deviceKey: ENTREE_KEY };

    const result = await sendForCurrentKey(state, (deviceKey) => {
      state.deviceKey = SORTIE_KEY;
      state.deviceKey = deviceKey;
      return Promise.resolve(deviceKey);
    });

    expect(result.isStale).toBe(false);
  });

  it('applies nothing of the identity or message but keeps the counted passage in the list for a stale answer', async () => {
    const state = { deviceKey: ENTREE_KEY, passages: [] as GatePassageResponse[] };
    const outcome = { kind: 'recorded', identity: entreeDemo, passage: countedEntry } as const;

    const { isStale } = await sendForCurrentKey(state, () => {
      state.deviceKey = SORTIE_KEY;
      return Promise.resolve(outcome);
    });

    expect(applyPressOutcome(state, outcome, isStale)).toEqual({ passages: [countedEntry] });
  });

  it('gives no error message for the old key when the request is refused by the network after the key changed', async () => {
    const state = { deviceKey: ENTREE_KEY, passages: [] as GatePassageResponse[] };
    const api = createGateApi(() => Promise.reject(new TypeError('Failed to fetch')));

    const { outcome, isStale } = await sendForCurrentKey(state, (deviceKey) => {
      state.deviceKey = SORTIE_KEY;
      return pressLoop({ loop: 'ENTRY', deviceKey, identity: null, pressedAt: new Date(), armedAt: null }, api);
    });
    const patch = applyPressOutcome(state, outcome, isStale);

    expect(outcome.kind).toBe('refused');
    expect(patch).toEqual({ passages: [] });
  });

  it('would have shown the network refusal had the key not changed', async () => {
    const state = { deviceKey: ENTREE_KEY, passages: [] as GatePassageResponse[] };
    const api = createGateApi(() => Promise.reject(new TypeError('Failed to fetch')));

    const { outcome, isStale } = await sendForCurrentKey(state, (deviceKey) =>
      pressLoop({ loop: 'ENTRY', deviceKey, identity: null, pressedAt: new Date(), armedAt: null }, api),
    );
    const patch = applyPressOutcome(state, outcome, isStale);

    expect(patch.message).toMatchObject({ isError: true });
    expect(messageText('fr', patch.message as ConsoleMessage)).not.toBe('');
  });
});
