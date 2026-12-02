import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { dashboardClient } from '../src/api/dashboardClient.ts';
import { formatDateTime } from '../src/i18n/formatNumbers.ts';
import { garageRoy, installFakeApi, pierre, sophie } from './fakeDashboardApi.ts';
import type { FakeApiState } from './fakeDashboardData.ts';
import { frenchLeftOnEnglishPage } from './frenchLeft.ts';
import { renderDashboard } from './renderDashboard.tsx';

const ROY_OPERATOR_ID = '00000000-0000-4000-8000-000000000102';
const LABELS = { incrementCents: 'Prix par incrément', incrementMinutes: 'Durée de l’incrément, en minutes', dailyCapCents: 'Plafond journalier', holdQuota: 'Places garanties' } as const;
const seededPricing = { incrementCents: 75, incrementMinutes: 15, dailyCapCents: 2500, holdQuota: 3 };
const royPricing = { incrementCents: '1,00', incrementMinutes: '20', dailyCapCents: '18,00', holdQuota: '4' };
const FIRST_CHANGE_AT = new Date('2026-12-02T14:00:00Z');

type PricingInput = Partial<Record<keyof typeof LABELS, string>>;

function pricedGarageRoy(api: FakeApiState): void {
  api.lots.set(ROY_OPERATOR_ID, [{ ...garageRoy, pricing: seededPricing }]);
}

async function openGarageRoy(prepare: (api: FakeApiState) => void = () => undefined) {
  const api = installFakeApi({ signedInAs: pierre });
  prepare(api);
  renderDashboard({ path: `/lots/${garageRoy.id}` });
  await screen.findByRole('heading', { level: 1, name: 'Garage Roy' });
  return api;
}

async function savePricing(input: PricingInput) {
  for (const [field, value] of Object.entries(input) as [keyof typeof LABELS, string][]) {
    const box = screen.getByRole('textbox', { name: LABELS[field] });
    await userEvent.clear(box);
    if (value !== '') {
      await userEvent.type(box, value);
    }
  }
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer la tarification' }));
}

async function historyLines(name = 'Changements de tarification, du plus récent au plus ancien'): Promise<HTMLElement[]> {
  return within(await screen.findByRole('list', { name })).getAllByRole('listitem');
}

async function firstHistoryLine(name?: string): Promise<HTMLElement> {
  const [first] = await historyLines(name);
  if (first === undefined) {
    throw new Error('The history shows no line.');
  }
  return first;
}

function factOf(line: HTMLElement, label: string): string | undefined {
  const term = within(line).getByText(label, { selector: 'dt' });
  return term.nextElementSibling?.textContent?.replace(/\s+/g, ' ');
}

describe('the pricing history of a lot', () => {
  it('adds a first line with the time, Pierre Roy, the previous values and the new ones', async () => {
    await openGarageRoy(pricedGarageRoy);

    await savePricing(royPricing);

    const first = await firstHistoryLine();
    expect(screen.getByRole('heading', { level: 2, name: 'Historique des tarifs' })).toBeDefined();
    expect(within(first).getByText(formatDateTime(FIRST_CHANGE_AT, 'fr')).getAttribute('datetime')).toBe(FIRST_CHANGE_AT.toISOString());
    expect(within(first).getByText('Pierre Roy')).toBeDefined();
    expect(factOf(first, 'Avant')).toBe('0,75 $ par 15 min, plafond 25,00 $, 3 garanties');
    expect(factOf(first, 'Après')).toBe('1,00 $ par 20 min, plafond 18,00 $, 4 garanties');
  });

  it('reads Aucun tarif as the previous values of a first pricing', async () => {
    await openGarageRoy();

    await savePricing(royPricing);

    expect(await historyLines()).toHaveLength(1);
    expect(factOf(await firstHistoryLine(), 'Avant')).toBe('Aucun tarif');
  });

  it('lists three saved changes newest first', async () => {
    await openGarageRoy();
    for (const dailyCapCents of ['18,00', '19,00', '20,00']) {
      await savePricing({ ...royPricing, dailyCapCents });
      await screen.findByText(`1,00 $ par 20 min, plafond ${dailyCapCents} $, 4 garanties`);
    }

    const lines = await historyLines();

    expect(lines.map((line) => factOf(line, 'Après'))).toEqual([
      '1,00 $ par 20 min, plafond 20,00 $, 4 garanties',
      '1,00 $ par 20 min, plafond 19,00 $, 4 garanties',
      '1,00 $ par 20 min, plafond 18,00 $, 4 garanties',
    ]);
  });

  it('adds no line when the daily cap is empty and the tariff is refused', async () => {
    await openGarageRoy(pricedGarageRoy);

    await savePricing({ ...royPricing, dailyCapCents: '' });

    expect(screen.getByText('Le plafond journalier est obligatoire')).toBeDefined();
    expect(await screen.findByText('Aucun changement de tarif enregistré.')).toBeDefined();
  });

  it('adds no line when Pierre saves the values already in place', async () => {
    const api = await openGarageRoy(pricedGarageRoy);

    await savePricing({ incrementCents: '0,75', incrementMinutes: '15', dailyCapCents: '25,00', holdQuota: '3' });

    await screen.findByText(/^Tarification enregistrée\./);
    expect(api.requests.filter((request) => request === `GET /lots/${garageRoy.id}/pricing-history`)).toHaveLength(2);
    expect(await screen.findByText('Aucun changement de tarif enregistré.')).toBeDefined();
  });

  it('answers Sophie not found for Garage Roy’s history, on the page and from the API', async () => {
    const api = installFakeApi({ signedInAs: sophie });
    api.pricingHistory.set(garageRoy.id, [{ changedAt: FIRST_CHANGE_AT.toISOString(), changedBy: 'Pierre Roy', previous: null, next: seededPricing }]);
    renderDashboard({ path: `/lots/${garageRoy.id}` });

    expect(await screen.findByRole('heading', { level: 1, name: 'Introuvable' })).toBeDefined();
    await expect(dashboardClient.pricingHistory(garageRoy.id)).rejects.toMatchObject({ code: 'LOT_NOT_FOUND' });
    expect(screen.queryByText('Pierre Roy')).toBeNull();
  });

  it('reads Pricing history and No pricing in English, with no French left', async () => {
    await openGarageRoy();
    await savePricing(royPricing);
    await historyLines();

    await userEvent.click(screen.getByRole('button', { name: 'English' }));

    const first = await firstHistoryLine('Pricing changes, newest first');
    expect(screen.getByRole('heading', { level: 2, name: 'Pricing history' })).toBeDefined();
    expect(factOf(first, 'Before')).toBe('No pricing');
    expect(factOf(first, 'After')).toBe('$1.00 per 20 min, cap $18.00, 4 guaranteed spots');
    await waitFor(() => expect(frenchLeftOnEnglishPage()).toEqual([]));
  });
});
