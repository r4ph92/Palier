import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi, parkingDemo, sophie } from './fakeDashboardApi.ts';
import type { FakeApiState } from './fakeDashboardData.ts';
import { parkingDemoMap } from './fakeMapData.ts';
import { frenchLeftOnEnglishPage } from './frenchLeft.ts';
import { renderDashboard } from './renderDashboard.tsx';

const MAP_PATH = `/lots/${parkingDemo.id}/map`;
const AISLE_B_ID = parkingDemoMap.levels[0]?.aisles[1]?.id ?? '';
const REMOVE_B = `DELETE /lots/${parkingDemo.id}/aisles/${AISLE_B_ID}`;
const AISLE_IN_USE = { status: 409, body: { statusCode: 409, error: 'AISLE_IN_USE', message: 'AISLE_IN_USE' } };

async function openMap(): Promise<FakeApiState> {
  const api = installFakeApi({ signedInAs: sophie });
  renderDashboard({ path: MAP_PATH });
  await screen.findByRole('heading', { level: 1, name: 'Plan et balises — Parking Démo' });
  return api;
}

function aisles() {
  return within(screen.getByRole('region', { name: /^(Allées|Aisles)$/ }));
}

function aisleNames(): string[] {
  return aisles()
    .getAllByRole('rowheader')
    .map((header) => header.textContent ?? '');
}

function beaconAisles(): string[] {
  const beacons = within(screen.getByRole('region', { name: 'Balises' }));
  return beacons.getAllByRole('row').slice(1).map((row) => row.children[1]?.textContent ?? '');
}

function planDescription(): string {
  const plan = screen.getByRole('img', { name: 'Plan du niveau P1' });
  return document.getElementById(plan.getAttribute('aria-describedby') ?? '')?.textContent ?? '';
}

// The question keeps the aisle code whole in its own element, so it is read from the question's text as a whole.
function questionText(): string {
  return aisles().getByRole('button', { name: /^(Annuler|Cancel)$/ }).parentElement?.firstElementChild?.textContent ?? '';
}

function statusText(): string {
  return aisles().getByRole('status').textContent ?? '';
}

function removalRequests(api: FakeApiState): string[] {
  return api.requests.filter((request) => request === REMOVE_B);
}

describe('removing an aisle from the map', () => {
  it('asks first, naming aisle B and its 5 spots, with the focus on the confirm button', async () => {
    await openMap();

    await userEvent.click(aisles().getByRole('button', { name: 'Retirer l’allée B' }));

    expect(questionText()).toBe('Retirer l’allée B\u00a0? 5\u00a0places seront retirées avec elle.');
    expect(document.activeElement).toBe(aisles().getByRole('button', { name: 'Confirmer le retrait de l’allée B' }));
  });

  it.each([
    ['the cancel button', () => userEvent.click(aisles().getByRole('button', { name: 'Annuler' }))],
    ['Escape', () => userEvent.keyboard('{Escape}')],
  ])('changes nothing when Sophie cancels with %s, and gives the focus back to the remove button', async (_way, cancel) => {
    const api = await openMap();
    await userEvent.click(aisles().getByRole('button', { name: 'Retirer l’allée B' }));

    await cancel();

    expect(aisleNames()).toEqual(['A', 'B', 'Voie de sortie']);
    expect(removalRequests(api)).toEqual([]);
    expect(document.activeElement).toBe(aisles().getByRole('button', { name: 'Retirer l’allée B' }));
  });

  it('takes B off the aisle list, the plan, the beacon table and the spot section once confirmed', async () => {
    const api = await openMap();
    await userEvent.click(aisles().getByRole('button', { name: 'Retirer l’allée B' }));

    await userEvent.click(aisles().getByRole('button', { name: 'Confirmer le retrait de l’allée B' }));

    await aisles().findByText(/^Allée B retirée/);
    expect(statusText()).toBe('Allée B retirée avec 5\u00a0places.');
    expect(aisleNames()).toEqual(['A', 'Voie de sortie']);
    expect(planDescription()).not.toMatch(/\bB\b/);
    expect(beaconAisles()).toEqual(['A', 'Voie de sortie']);
    const spotAisles = within(screen.getByRole('combobox', { name: 'Allée affichée' })).getAllByRole('option');
    expect(spotAisles.map((option) => option.textContent)).toEqual(['P1 · allée A']);
    expect(document.activeElement).toBe(aisles().getByRole('heading', { name: 'Allées' }));
    expect(removalRequests(api)).toHaveLength(1);
  });

  it('says the aisle is in use and keeps B when a spot of B is taken or a driver is asked about B', async () => {
    const api = await openMap();
    api.answers.set(REMOVE_B, AISLE_IN_USE);
    await userEvent.click(aisles().getByRole('button', { name: 'Retirer l’allée B' }));

    await userEvent.click(aisles().getByRole('button', { name: 'Confirmer le retrait de l’allée B' }));

    const alert = await aisles().findByRole('alert');
    expect(alert.textContent).toBe('Allée utilisée — réessayez après la sortie.');
    expect(document.activeElement).toBe(alert);
    expect(aisleNames()).toEqual(['A', 'B', 'Voie de sortie']);
  });

  it('offers no remove action on the exit lane', async () => {
    await openMap();

    const exitRow = aisles().getByRole('rowheader', { name: 'Voie de sortie' }).closest('tr') as HTMLElement;

    expect(within(exitRow).queryAllByRole('button')).toEqual([]);
  });

  it('reads the map again when B was already gone, and says so', async () => {
    const api = await openMap();
    await userEvent.click(aisles().getByRole('button', { name: 'Retirer l’allée B' }));
    api.maps.set(parkingDemo.id, { ...parkingDemoMap, levels: parkingDemoMap.levels.map((level) => ({ ...level, aisles: level.aisles.filter(({ id }) => id !== AISLE_B_ID) })) });

    await userEvent.click(aisles().getByRole('button', { name: 'Confirmer le retrait de l’allée B' }));

    expect((await aisles().findByRole('alert')).textContent).toBe('Cette allée est introuvable. Le plan a été rechargé.');
    expect(aisleNames()).toEqual(['A', 'Voie de sortie']);
  });

  it('reads Remove aisle, the question and the refusal in English, with no French left', async () => {
    const api = await openMap();
    await userEvent.click(screen.getByRole('button', { name: 'English' }));
    api.answers.set(REMOVE_B, AISLE_IN_USE);

    await userEvent.click(aisles().getByRole('button', { name: 'Remove aisle B' }));
    expect(questionText()).toBe('Remove aisle B? 5 spots will be removed with it.');
    await userEvent.click(aisles().getByRole('button', { name: 'Confirm removal of aisle B' }));

    expect((await aisles().findByRole('alert')).textContent).toBe('Aisle in use — try again after the vehicle leaves.');
    expect(aisles().getAllByRole('button', { name: /^Remove aisle [AB]$/ }).map((button) => button.textContent)).toEqual(['Remove aisle', 'Remove aisle']);
    expect(frenchLeftOnEnglishPage()).toEqual([]);
  });

  it('says how many spots went with B in English once removed', async () => {
    await openMap();
    await userEvent.click(screen.getByRole('button', { name: 'English' }));
    await userEvent.click(aisles().getByRole('button', { name: 'Remove aisle B' }));

    await userEvent.click(aisles().getByRole('button', { name: 'Confirm removal of aisle B' }));

    expect(await aisles().findByText('Aisle B removed with 5 spots.')).toBeDefined();
  });
});
