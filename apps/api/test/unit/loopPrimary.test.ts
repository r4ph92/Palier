import type { GateIdentity } from '@palier/shared-types';
import { describe, expect, it } from 'vitest';
import { isLoopPrimary, ONLINE, type Connection } from '../../src/http/demo/offlineControls.js';

const DEVICE_KEY = 'gkXGrHor9PJGFGYu4xrNZ5nMkid18rTHXBmuCuI63as';
const entreeDemo: GateIdentity = { id: 'gate-701', name: 'Entrée Démo', kind: 'ENTRY', lotName: 'Parking Démo' };
const sortieDemo: GateIdentity = { id: 'gate-702', name: 'Sortie Démo', kind: 'EXIT', lotName: 'Parking Démo' };
const online = { connection: ONLINE, deviceKey: DEVICE_KEY, isSending: false };

describe('isLoopPrimary', () => {
  it('marks only the loop of the identified gate', () => {
    const state = { ...online, identity: sortieDemo };

    expect(isLoopPrimary('EXIT', state)).toBe(true);
    expect(isLoopPrimary('ENTRY', state)).toBe(false);
  });

  it('marks no loop before the gate is identified or without a key', () => {
    expect(isLoopPrimary('EXIT', { ...online, identity: null })).toBe(false);
    expect(isLoopPrimary('ENTRY', { ...online, identity: null })).toBe(false);
    expect(isLoopPrimary('EXIT', { ...online, deviceKey: '', identity: sortieDemo })).toBe(false);
  });

  it('marks only the loop of the offline queue', () => {
    const connection: Connection = { kind: 'offline', queue: { kind: 'ENTRY', gateId: entreeDemo.id, gateName: entreeDemo.name, items: [] } };
    const state = { ...online, connection, identity: entreeDemo };

    expect(isLoopPrimary('ENTRY', state)).toBe(true);
    expect(isLoopPrimary('EXIT', state)).toBe(false);
  });

  it('drops the mark while a press is being sent', () => {
    expect(isLoopPrimary('EXIT', { ...online, identity: sortieDemo, isSending: true })).toBe(false);
  });
});
