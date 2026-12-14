import type { DashboardMapAisle } from '@palier/shared-types';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { parkingDemo, sophie } from './fakeDashboardApi.ts';
import type { FakeApiState } from './fakeDashboardData.ts';
import { entreeDemo } from './fakeEquipmentData.ts';
import { PARKING_DEMO_AISLE_A_ID } from './fakeGateData.ts';
import { parkingDemoMap } from './fakeMapData.ts';
import { gateItemOf, openGatesOf } from './gatesPageSteps.ts';

const AISLE_B = parkingDemoMap.levels[0]?.aisles[1] as DashboardMapAisle;
const ENTRY_AISLE_REQUEST = `PUT /lots/${parkingDemo.id}/gates/${entreeDemo.id}/entry-aisle`;
const MAP_REQUEST = `GET /lots/${parkingDemo.id}/map`;

function entryAisleSelect(gateName = 'Entrée Démo'): HTMLSelectElement {
  return within(gateItemOf(gateName)).getByRole<HTMLSelectElement>('combobox', { name: 'Allée à l’entrée' });
}

function storedEntryAisleOf(api: FakeApiState): string | null | undefined {
  return api.gates.get(parkingDemo.id)?.find(({ id }) => id === entreeDemo.id)?.entryAisleId;
}

describe('the aisle an entry gate opens onto', () => {
  it('shows Entrée Démo opening onto aisle A, choosing among the parking aisles of the plan but never the exit lane', async () => {
    await openGatesOf(sophie, parkingDemo.id);

    const select = entryAisleSelect();

    expect(select.value).toBe(PARKING_DEMO_AISLE_A_ID);
    expect([...select.options].map(({ text }) => text)).toEqual(['Aucune', 'A (niveau P1)', 'B (niveau P1)']);
    expect(select.getAttribute('aria-describedby')).toBe(`${select.id}-hint`);
    expect(within(gateItemOf('Sortie Démo')).queryByRole('combobox')).toBeNull();
  });

  it('saves aisle B as soon as it is chosen, and says so in the row', async () => {
    const api = await openGatesOf(sophie, parkingDemo.id);

    await userEvent.selectOptions(entryAisleSelect(), AISLE_B.id);

    expect(await within(gateItemOf('Entrée Démo')).findByText('Allée à l’entrée enregistrée : Entrée Démo.')).toBeDefined();
    expect(entryAisleSelect().value).toBe(AISLE_B.id);
    expect(storedEntryAisleOf(api)).toBe(AISLE_B.id);
    expect(api.requests.filter((request) => request === ENTRY_AISLE_REQUEST)).toHaveLength(1);
  });

  it('clears the aisle with « Aucune »', async () => {
    const api = await openGatesOf(sophie, parkingDemo.id);

    await userEvent.selectOptions(entryAisleSelect(), 'Aucune');

    expect(await within(gateItemOf('Entrée Démo')).findByText('Allée à l’entrée enregistrée : Entrée Démo.')).toBeDefined();
    expect(entryAisleSelect().value).toBe('');
    expect(storedEntryAisleOf(api)).toBeNull();
  });

  it('marks the field busy while saving, keeps the choice shown, and sends no second choice meanwhile', async () => {
    const api = await openGatesOf(sophie, parkingDemo.id);
    api.answers.set(ENTRY_AISLE_REQUEST, 'pending');

    await userEvent.selectOptions(entryAisleSelect(), AISLE_B.id);
    await userEvent.selectOptions(entryAisleSelect(), 'Aucune');

    expect(entryAisleSelect().closest('[aria-busy]')?.getAttribute('aria-busy')).toBe('true');
    expect(within(gateItemOf('Entrée Démo')).getByText('Enregistrement…')).toBeDefined();
    expect(entryAisleSelect().value).toBe(AISLE_B.id);
    expect(api.requests.filter((request) => request === ENTRY_AISLE_REQUEST)).toHaveLength(1);
  });

  it('says an aisle removed meanwhile is not found, reloads the plan, and goes back to the saved aisle', async () => {
    const api = await openGatesOf(sophie, parkingDemo.id);
    api.answers.set(ENTRY_AISLE_REQUEST, { status: 404, body: { statusCode: 404, error: 'AISLE_NOT_FOUND', message: '' } });

    await userEvent.selectOptions(entryAisleSelect(), AISLE_B.id);

    expect(await screen.findByText('Cette allée est introuvable. Le plan a été rechargé.')).toBeDefined();
    expect(api.requests.filter((request) => request === MAP_REQUEST)).toHaveLength(2);
    expect(entryAisleSelect().value).toBe(PARKING_DEMO_AISLE_A_ID);
  });

  it('reads the field in English', async () => {
    await openGatesOf(sophie, parkingDemo.id);

    await userEvent.click(screen.getByRole('button', { name: 'English' }));

    const select = await within(gateItemOf('Entrée Démo')).findByRole<HTMLSelectElement>('combobox', { name: 'Aisle at the entrance' });
    expect([...select.options].map(({ text }) => text)).toEqual(['None', 'A (level P1)', 'B (level P1)']);
  });
});
