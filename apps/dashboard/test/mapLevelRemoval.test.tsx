import type { DashboardLotMap, DashboardMapLevel } from '@palier/shared-types';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi, parkingDemo, sophie } from './fakeDashboardApi.ts';
import type { FakeApiState } from './fakeDashboardData.ts';
import { NO_BATTERY_READING, parkingDemoMap } from './fakeMapData.ts';
import { frenchLeftOnEnglishPage } from './frenchLeft.ts';
import { renderDashboard } from './renderDashboard.tsx';

const MAP_PATH = `/lots/${parkingDemo.id}/map`;
const P1_ID = parkingDemoMap.levels[0]?.id ?? '';
const P2_ID = '00000000-0000-4000-8000-000000000302';
const REMOVE_P1 = `DELETE /lots/${parkingDemo.id}/levels/${P1_ID}`;
const REMOVE_P2 = `DELETE /lots/${parkingDemo.id}/levels/${P2_ID}`;
const LEVEL_IN_USE = { status: 409, body: { statusCode: 409, error: 'LEVEL_IN_USE', message: 'LEVEL_IN_USE' } };
const ONLINE_LOT_KEEPS_A_LEVEL = { status: 409, body: { statusCode: 409, error: 'ONLINE_LOT_KEEPS_A_LEVEL', message: 'ONLINE_LOT_KEEPS_A_LEVEL' } };

// Sophie added P2 with aisle C and its 4 spots after P1.
const levelP2: DashboardMapLevel = {
  id: P2_ID,
  code: 'P2',
  displayOrder: 2,
  aisles: [{ id: '00000000-0000-4000-8000-000000000404', code: 'C', beaconMinor: 3, isExitLane: false, rectangle: { x: 0, y: 0, width: 100, height: 40 }, spotCount: 4, ...NO_BATTERY_READING }],
};
const demoWithP2: DashboardLotMap = { ...parkingDemoMap, levels: [...parkingDemoMap.levels, levelP2] };

async function openMap(map: DashboardLotMap = demoWithP2): Promise<FakeApiState> {
  const api = installFakeApi({ signedInAs: sophie });
  api.maps.set(parkingDemo.id, map);
  renderDashboard({ path: MAP_PATH });
  await screen.findByRole('heading', { level: 1, name: 'Plan et balises — Parking Démo' });
  return api;
}

function levels() {
  return within(screen.getByRole('region', { name: /^(Niveaux|Levels)$/ }));
}

function levelCodes(): string[] {
  return levels()
    .getAllByRole('listitem')
    .map((item) => item.querySelector('.row-name')?.textContent ?? '');
}

function beaconRows(): string[][] {
  const beacons = within(screen.getByRole('region', { name: 'Balises' }));
  return beacons
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.children].slice(0, 3).map((cell) => cell.textContent ?? ''));
}

function shownLevels(): string[] {
  return within(screen.getByRole('combobox', { name: 'Niveau affiché' }))
    .getAllByRole('option')
    .map((option) => option.textContent ?? '');
}

// The question keeps the level code whole in its own element, so it is read from the question's text as a whole.
function questionText(): string {
  return levels().getByRole('button', { name: /^(Annuler|Cancel)$/ }).parentElement?.firstElementChild?.textContent ?? '';
}

async function askAndConfirm(code: string): Promise<void> {
  await userEvent.click(levels().getByRole('button', { name: `Retirer le niveau ${code}` }));
  await userEvent.click(levels().getByRole('button', { name: `Confirmer le retrait du niveau ${code}` }));
}

describe('removing a level from the map', () => {
  it('asks first, naming P2, aisle C and its 4 spots, with the focus on the confirm button', async () => {
    await openMap();

    await userEvent.click(levels().getByRole('button', { name: 'Retirer le niveau P2' }));

    expect(questionText()).toBe('Retirer le niveau P2 ? Allée retirée avec lui : C (4 places).');
    expect(document.activeElement).toBe(levels().getByRole('button', { name: 'Confirmer le retrait du niveau P2' }));
  });

  it.each([
    ['the cancel button', () => userEvent.click(levels().getByRole('button', { name: 'Annuler' }))],
    ['Escape', () => userEvent.keyboard('{Escape}')],
  ])('changes nothing when Sophie cancels with %s, and gives the focus back to the remove button', async (_way, cancel) => {
    const api = await openMap();
    await userEvent.click(levels().getByRole('button', { name: 'Retirer le niveau P2' }));

    await cancel();

    expect(levelCodes()).toEqual(['P1', 'P2']);
    expect(api.requests).not.toContain(REMOVE_P2);
    expect(document.activeElement).toBe(levels().getByRole('button', { name: 'Retirer le niveau P2' }));
  });

  it('takes P2 and aisle C off the level list, the plan and the beacon table once confirmed, P1 still first', async () => {
    await openMap();

    await askAndConfirm('P2');

    expect(await levels().findByText('Niveau P2 retiré.')).toBeDefined();
    expect(levelCodes()).toEqual(['P1']);
    expect(shownLevels()).toEqual(['P1']);
    expect(beaconRows().map(([, aisle]) => aisle)).toEqual(['A', 'B', 'Voie de sortie']);
    expect(document.activeElement).toBe(levels().getByRole('heading', { name: 'Niveaux' }));
  });

  it('says the exit lane moves to P2 when P1 is removed, then shows it on P2 with minor 0', async () => {
    await openMap();
    await userEvent.click(levels().getByRole('button', { name: 'Retirer le niveau P1' }));

    expect(questionText()).toBe('Retirer le niveau P1 ? Allées retirées avec lui : A, B (10 places). La voie de sortie passera au niveau P2.');
    await userEvent.click(levels().getByRole('button', { name: 'Confirmer le retrait du niveau P1' }));

    await levels().findByText('Niveau P1 retiré.');
    expect(levelCodes()).toEqual(['P2']);
    expect(beaconRows()).toEqual([
      ['P2', 'C', '3'],
      ['P2', 'Voie de sortie', '0'],
    ]);
  });

  it('drops the last move’s announcement once a level is removed, and keeps the focus on the section title', async () => {
    await openMap();
    await userEvent.click(levels().getByRole('button', { name: 'Monter P2' }));
    await levels().findByText('P2, position 1 sur 2');

    await askAndConfirm('P1');

    await levels().findByText('Niveau P1 retiré.');
    expect(levels().queryByText(/position/)).toBeNull();
    expect(document.activeElement).toBe(levels().getByRole('heading', { name: 'Niveaux' }));
  });

  it('says the level is in use and keeps P2 when a spot of an aisle of P2 is taken or a driver is asked about it', async () => {
    const api = await openMap();
    api.answers.set(REMOVE_P2, LEVEL_IN_USE);

    await askAndConfirm('P2');

    const alert = await levels().findByRole('alert');
    expect(alert.textContent).toBe('Niveau utilisé — réessayez après la sortie.');
    expect(document.activeElement).toBe(alert);
    expect(levelCodes()).toEqual(['P1', 'P2']);
  });

  it('says an online lot keeps a level when Sophie removes its only level, and P1 stays', async () => {
    const api = await openMap(parkingDemoMap);
    api.answers.set(REMOVE_P1, ONLINE_LOT_KEEPS_A_LEVEL);
    await userEvent.click(levels().getByRole('button', { name: 'Retirer le niveau P1' }));

    expect(questionText()).toBe('Retirer le niveau P1 ? Allées retirées avec lui : A, B (10 places). La voie de sortie sera retirée avec lui.');
    await userEvent.click(levels().getByRole('button', { name: 'Confirmer le retrait du niveau P1' }));

    expect((await levels().findByRole('alert')).textContent).toBe('Un stationnement en ligne garde au moins un niveau.');
    expect(levelCodes()).toEqual(['P1']);
  });

  it('reads the map again when P2 was already gone, and says so', async () => {
    const api = await openMap();
    await userEvent.click(levels().getByRole('button', { name: 'Retirer le niveau P2' }));
    api.maps.set(parkingDemo.id, parkingDemoMap);

    await userEvent.click(levels().getByRole('button', { name: 'Confirmer le retrait du niveau P2' }));

    expect((await levels().findByRole('alert')).textContent).toMatch(/^Ce niveau est introuvable/);
    expect(levelCodes()).toEqual(['P1']);
  });

  it('reads Remove level, the question and the refusal in English, with no French left', async () => {
    const api = await openMap();
    await userEvent.click(screen.getByRole('button', { name: 'English' }));
    api.answers.set(REMOVE_P2, LEVEL_IN_USE);

    await userEvent.click(levels().getByRole('button', { name: 'Remove level P2' }));
    expect(questionText()).toBe('Remove level P2? Aisle removed with it: C (4 spots).');
    await userEvent.click(levels().getByRole('button', { name: 'Confirm removal of level P2' }));

    expect((await levels().findByRole('alert')).textContent).toBe('Level in use — try again after the vehicle leaves.');
    expect(levels().getAllByRole('button', { name: /^Remove level P[12]$/ }).map((button) => button.textContent)).toEqual(['Remove level', 'Remove level']);
    expect(frenchLeftOnEnglishPage()).toEqual([]);
  });

  it('says the level was removed in English', async () => {
    await openMap();
    await userEvent.click(screen.getByRole('button', { name: 'English' }));
    await userEvent.click(levels().getByRole('button', { name: 'Remove level P2' }));

    await userEvent.click(levels().getByRole('button', { name: 'Confirm removal of level P2' }));

    expect(await levels().findByText('Level P2 removed.')).toBeDefined();
  });
});
