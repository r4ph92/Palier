import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi, parkingDemo, sophie } from './fakeDashboardApi.ts';
import type { FakeApiState } from './fakeDashboardData.ts';
import { frenchLeftOnEnglishPage } from './frenchLeft.ts';
import { renderDashboard } from './renderDashboard.tsx';

const PARKING_DEMO_MAP = `/lots/${parkingDemo.id}/map`;

async function openParkingDemoMap(): Promise<FakeApiState> {
  const api = installFakeApi({ signedInAs: sophie });
  renderDashboard({ path: PARKING_DEMO_MAP });
  await screen.findByRole('heading', { level: 1, name: 'Plan et balises — Parking Démo' });
  return api;
}

async function retype(label: string, value: string): Promise<void> {
  const box = screen.getByRole('textbox', { name: label });
  await userEvent.clear(box);
  if (value !== '') {
    await userEvent.type(box, value);
  }
}

function beaconRows(): (string | null)[][] {
  const beacons = within(screen.getByRole('region', { name: 'Balises' }));
  return beacons
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.children].slice(0, 3).map((cell) => cell.textContent));
}

function errorOf(label: string): string | undefined {
  const box = screen.getByRole('textbox', { name: label });
  return document.getElementById(`${box.id}-error`)?.textContent?.replace(/\s/g, ' ');
}

function savedAisles(api: FakeApiState) {
  return api.maps.get(parkingDemo.id)?.levels[0]?.aisles.map(({ code, beaconMinor, rectangle }) => ({ code, beaconMinor, rectangle }));
}

describe('renaming a level', () => {
  it('renames P1 to N1 in the list, the plan and Balises, its aisles keeping their minors and their place', async () => {
    const api = await openParkingDemoMap();
    const aislesBefore = savedAisles(api);

    await userEvent.click(screen.getByRole('button', { name: 'Renommer le niveau P1' }));
    expect(document.activeElement?.textContent).toBe('Renommer le niveau P1');
    await retype('Code du niveau', 'N1');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await screen.findByText('Niveau N1 enregistré.');
    expect(screen.getByRole('button', { name: 'Renommer le niveau N1' })).toBe(document.activeElement);
    expect(screen.getByRole('img', { name: 'Plan du niveau N1' })).toBeDefined();
    expect(beaconRows()).toEqual([['N1', 'A', '1'], ['N1', 'B', '2'], ['N1', 'Voie de sortie', '0']]);
    expect(savedAisles(api)).toEqual(aislesBefore);
    expect(screen.getByRole('button', { name: 'Ajouter le niveau' })).toBeDefined();
  });

  it('refuses renaming P2 to P1 beside the code, and P2 keeps its code', async () => {
    const api = await openParkingDemoMap();
    await userEvent.type(screen.getByRole('textbox', { name: 'Code du niveau' }), 'P2');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter le niveau' }));
    await screen.findByText('Niveau P2 ajouté.');

    await userEvent.click(screen.getByRole('button', { name: 'Renommer le niveau P2' }));
    await retype('Code du niveau', 'P1');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await screen.findByText('Ce stationnement a déjà un niveau avec ce code.');
    expect(api.maps.get(parkingDemo.id)?.levels.map(({ code }) => code)).toEqual(['P1', 'P2']);
  });

  it('closes on Annuler without sending anything, focus back on its button', async () => {
    const api = await openParkingDemoMap();

    await userEvent.click(screen.getByRole('button', { name: 'Renommer le niveau P1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(screen.getByRole('button', { name: 'Renommer le niveau P1' })).toBe(document.activeElement);
    expect(api.requests.some((request) => request.startsWith('PUT') && request.includes('/levels/'))).toBe(false);
  });
});

describe('editing an aisle', () => {
  it('renames A to A1 and redraws it at 120 by 40, keeping minor 1', async () => {
    const api = await openParkingDemoMap();

    await userEvent.click(screen.getByRole('button', { name: 'Modifier l’allée A' }));
    expect(screen.getByText('Le minor 1 de sa balise ne change pas.')).toBeDefined();
    expect(screen.getByRole('textbox', { name: 'Largeur' })).toHaveProperty('value', '100');
    await retype('Code de l’allée', 'A1');
    await retype('Largeur', '120');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await screen.findByText('Allée A1 enregistrée.');
    const plan = screen.getByRole('img', { name: 'Plan du niveau P1' });
    expect(plan.querySelector('.plan-aisle-draft')).toBeNull();
    expect([...plan.querySelectorAll('rect')].map((rect) => rect.getAttribute('width'))).toContain('120');
    expect(beaconRows()).toContainEqual(['P1', 'A1', '1']);
    expect(savedAisles(api)).toContainEqual({ code: 'A1', beaconMinor: 1, rectangle: { x: 0, y: 0, width: 120, height: 40 } });
  });

  it('draws the aisle as typed dashed, without its saved rectangle', async () => {
    await openParkingDemoMap();

    await userEvent.click(screen.getByRole('button', { name: 'Modifier l’allée A' }));
    await retype('Largeur', '120');

    const plan = screen.getByRole('img', { name: 'Plan du niveau P1' });
    expect(plan.querySelectorAll('rect')).toHaveLength(2);
    expect(plan.querySelector('.plan-aisle-draft rect')?.getAttribute('width')).toBe('120');
    expect(screen.getByText('Allées dessinées : B. Allée en cours de modification, en pointillé.')).toBeDefined();
  });

  it('refuses renaming A to B beside the code, and A keeps its code', async () => {
    const api = await openParkingDemoMap();

    await userEvent.click(screen.getByRole('button', { name: 'Modifier l’allée A' }));
    await retype('Code de l’allée', 'B');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await screen.findByText('Ce niveau a déjà une allée avec ce code.');
    expect(errorOf('Code de l’allée')).toBe('Ce niveau a déjà une allée avec ce code.');
    expect(savedAisles(api)?.map(({ code }) => code)).toEqual(['A', 'B', 'Sortie']);
  });

  it.each([
    ['Sortie', { label: 'Code de l’allée', value: 'Sortie', message: 'Ce code est réservé à la voie de sortie. Choisissez-en un autre.' }],
    ['an empty code', { label: 'Code de l’allée', value: '', message: 'Le code de l’allée doit compter de 1 à 10 caractères : lettres de A à Z (accents français permis), chiffres, espaces et traits d’union seulement.' }],
    ['a Cyrillic code', { label: 'Code de l’allée', value: 'А', message: 'Le code de l’allée doit compter de 1 à 10 caractères : lettres de A à Z (accents français permis), chiffres, espaces et traits d’union seulement.' }],
    ['a width of 0', { label: 'Largeur', value: '0', message: 'Un nombre entier de 1 à 10 000.' }],
  ])('refuses %s as when adding an aisle, and sends nothing', async (_case, { label, value, message }) => {
    const api = await openParkingDemoMap();

    await userEvent.click(screen.getByRole('button', { name: 'Modifier l’allée A' }));
    await retype(label, value);
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(errorOf(label)).toBe(message);
    expect(api.requests.some((request) => request.startsWith('PUT') && /\/aisles\/[^/]+$/.test(request))).toBe(false);
  });

  it('offers no edit on the exit lane', async () => {
    await openParkingDemoMap();

    const aisles = within(screen.getByRole('region', { name: 'Allées' }));
    const exitRow = aisles.getByRole('rowheader', { name: 'Voie de sortie' }).closest('tr');

    expect(within(exitRow as HTMLElement).queryByRole('button')).toBeNull();
    expect(aisles.getAllByRole('button', { name: /^Modifier l’allée / }).map((button) => button.getAttribute('aria-label'))).toEqual(['Modifier l’allée A', 'Modifier l’allée B']);
  });
});

describe('the edit forms in English', () => {
  it('rename a level and edit an aisle entirely in English, errors included', async () => {
    await openParkingDemoMap();
    await userEvent.click(screen.getByRole('button', { name: 'English' }));
    await screen.findByRole('heading', { level: 1, name: 'Map and beacons — Parking Démo' });

    await userEvent.click(screen.getByRole('button', { name: 'Rename level P1' }));
    expect(screen.getByText('Its aisles keep their minors and their place on the plan.')).toBeDefined();
    expect(frenchLeftOnEnglishPage()).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await userEvent.click(screen.getByRole('button', { name: 'Edit aisle A' }));
    await retype('Aisle code', 'B');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByText('This level already has an aisle with this code.');
    expect(screen.getByText('Its beacon keeps minor 1.')).toBeDefined();
    expect(frenchLeftOnEnglishPage()).toEqual([]);
  });
});
