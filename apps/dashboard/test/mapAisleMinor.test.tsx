import type { DashboardMapAisle } from '@palier/shared-types';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi, parkingDemo, sophie } from './fakeDashboardApi.ts';
import type { FakeApiState } from './fakeDashboardData.ts';
import { parkingDemoMap } from './fakeMapData.ts';
import { frenchLeftOnEnglishPage } from './frenchLeft.ts';
import { renderDashboard } from './renderDashboard.tsx';

const MAP_PATH = `/lots/${parkingDemo.id}/map`;
const AISLE_A = parkingDemoMap.levels[0]?.aisles[0] as DashboardMapAisle;
const MINOR_REQUEST = `PUT /lots/${parkingDemo.id}/aisles/${AISLE_A.id}/beacon-minor`;

function beacons() {
  return within(screen.getByRole('region', { name: /^(Balises|Beacons)$/ }));
}

function minorShownFor(aisleName: string): string {
  const row = beacons().getByRole('rowheader', { name: aisleName }).closest('tr') as HTMLElement;
  return within(row).getAllByRole('cell').at(1)?.textContent ?? '';
}

function minorForm() {
  return within(screen.getByRole('region', { name: /^(Changer le minor d’une allée|Change an aisle’s minor)$/ }));
}

async function openMap(): Promise<FakeApiState> {
  const api = installFakeApi({ signedInAs: sophie });
  renderDashboard({ path: MAP_PATH });
  await screen.findByRole('heading', { level: 1, name: 'Plan et balises — Parking Démo' });
  return api;
}

async function changeMinor(minor: string, { aisleLabel = 'Allée', minorLabel = 'Nouveau minor', submit = 'Changer le minor' } = {}): Promise<void> {
  const form = minorForm();
  await userEvent.selectOptions(form.getByRole('combobox', { name: aisleLabel }), AISLE_A.id);
  if (minor !== '') {
    await userEvent.type(form.getByRole('textbox', { name: minorLabel }), minor);
  }
  await userEvent.click(form.getByRole('button', { name: submit }));
}

describe('changing an aisle’s beacon minor on the map', () => {
  it('changes A from 1 to 7, shows it in the beacon table and says to reprogram the beacon', async () => {
    const api = await openMap();

    await changeMinor('7');

    expect(await screen.findByText('Reprogrammez la balise de l’allée A avec le minor 7.')).toBeDefined();
    expect(minorShownFor('A')).toBe('7');
    expect(api.requests.filter((request) => request === MINOR_REQUEST)).toHaveLength(1);
  });

  it('offers every aisle but the exit lane, with its current minor', async () => {
    await openMap();

    const options = minorForm().getAllByRole('option').map((option) => option.textContent);

    expect(options).toEqual(['Niveau P1, allée A — minor 1', 'Niveau P1, allée B — minor 2']);
  });

  it('says a vehicle has just entered, and A keeps minor 1', async () => {
    const api = await openMap();
    api.answers.set(MINOR_REQUEST, { status: 409, body: { statusCode: 409, error: 'VEHICLE_ENTERING', message: 'VEHICLE_ENTERING' } });

    await changeMinor('7');

    expect(await minorForm().findByRole('alert')).toHaveProperty('textContent', 'Un véhicule vient d’entrer : réessayez dans quelques minutes.');
    expect(minorShownFor('A')).toBe('1');
  });

  it('refuses B’s minor 2 beside the field, and A keeps minor 1', async () => {
    await openMap();

    await changeMinor('2');

    expect(await minorForm().findByText('Une autre allée de ce stationnement utilise déjà ce minor.')).toBeDefined();
    expect(minorShownFor('A')).toBe('1');
  });

  it.each(['0', '65536', '1,5', 'abc', ''])('refuses %p with the range message and sends nothing', async (minor) => {
    const api = await openMap();

    await changeMinor(minor);

    expect(minorForm().getByText('Entrez un nombre entier de 1 à 65 535. Le minor 0 est réservé à la voie de sortie.')).toBeDefined();
    expect(minorForm().getByRole('textbox')).toHaveProperty('ariaInvalid', 'true');
    expect(api.requests.filter((request) => request === MINOR_REQUEST)).toHaveLength(0);
    expect(minorShownFor('A')).toBe('1');
  });

  it('outlines its button, so the level form keeps the one filled button', async () => {
    await openMap();

    expect(minorForm().getByRole('button').className).toBe('secondary-button');
  });

  it('reads every label, the reminder and the errors in English, with no French left', async () => {
    const api = await openMap();
    await userEvent.click(screen.getByRole('button', { name: 'English' }));
    const english = { aisleLabel: 'Aisle', minorLabel: 'New minor', submit: 'Change the minor' };

    await changeMinor('7', english);

    expect(await screen.findByText('Reprogram the beacon of aisle A with minor 7.')).toBeDefined();
    expect(frenchLeftOnEnglishPage()).toEqual([]);
    api.answers.set(MINOR_REQUEST, { status: 409, body: { statusCode: 409, error: 'VEHICLE_ENTERING', message: 'VEHICLE_ENTERING' } });
    await userEvent.click(minorForm().getByRole('button', { name: 'Change the minor' }));
    expect(await minorForm().findByRole('alert')).toHaveProperty('textContent', 'A vehicle has just entered: try again in a few minutes.');
  });
});
