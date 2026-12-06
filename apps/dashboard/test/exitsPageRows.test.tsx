import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { formatExitShare } from '../src/exits/exitShares.ts';
import { garageRoy, installFakeApi, parkingDemo, pierre, sophie } from './fakeDashboardApi.ts';
import { renderDashboard } from './renderDashboard.tsx';

const PAGE = `/lots/${parkingDemo.id}/exits`;
const NARROW_NO_BREAK_SPACE = ' ';
const WHITESPACE = /\s+/g;

async function rows(): Promise<HTMLElement[]> {
  const list = await screen.findByRole('list', { name: /Sorties par mode|Exits by identification/ });
  return within(list).getAllByRole('listitem');
}

function rowsAsText(items: readonly HTMLElement[]): string[] {
  return items.map((item) => `${item.firstElementChild?.textContent} ${item.querySelector('.figure')?.textContent}`);
}

describe('the exits page, one share per row', () => {
  it('shows five rows in the card order, label then share, in French', async () => {
    installFakeApi({ signedInAs: sophie });
    renderDashboard({ path: PAGE });

    const items = await rows();

    expect(rowsAsText(items)).toEqual(['Balise 50 %', 'App 30 %', 'Plaque 20 %', 'Transpondeur 0 %', 'Personnel 0 %'].map((row) => row.replace(/ (?=\d+ %)/, ' ').replace(' %', `${NARROW_NO_BREAK_SPACE}%`)));
  });

  it('hides every dot from a screen reader and keeps the list text of #78', async () => {
    installFakeApi({ signedInAs: sophie });
    const { container } = renderDashboard({ path: PAGE });
    const list = await screen.findByRole('list', { name: 'Sorties par mode d’identification' });

    const dots = [...container.querySelectorAll('.share-separator')];

    expect(dots).toHaveLength(4);
    expect(dots.every((dot) => dot.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect((list.textContent ?? '').replace(WHITESPACE, ' ').trim()).toBe('Balise 50 % · App 30 % · Plaque 20 % · Transpondeur 0 % · Personnel 0 %');
  });

  it('separates the French figure from its sign with U+202F and the English one not at all', () => {
    expect(formatExitShare(50, 'fr')).toBe(`50${NARROW_NO_BREAK_SPACE}%`);
    expect(formatExitShare(50, 'en')).toBe('50%');
  });

  it('reads Beacon, App, Plate, Transponder, Staff in English', async () => {
    installFakeApi({ signedInAs: sophie });
    renderDashboard({ path: PAGE });
    await rows();

    await userEvent.click(screen.getByRole('button', { name: 'English' }));

    await screen.findByRole('list', { name: 'Exits by identification method' });
    expect(rowsAsText(await rows())).toEqual(['Beacon 50%', 'App 30%', 'Plate 20%', 'Transponder 0%', 'Staff 0%']);
  });

  it('shows five waiting rows while the read is slow', async () => {
    installFakeApi({ signedInAs: sophie, answers: { [`GET /lots/${parkingDemo.id}/exits`]: 'pending' } });
    const { container } = renderDashboard({ path: PAGE });

    await waitFor(() => expect(container.querySelectorAll('.skeleton-row')).toHaveLength(5));
  });

  it('reads the empty state with its muted help text and no list, in French then English', async () => {
    installFakeApi({ signedInAs: pierre });
    renderDashboard({ path: `/lots/${garageRoy.id}/exits` });

    expect(await screen.findByText('Aucune sortie sur 30 jours')).toBeDefined();
    const hint = screen.getByText('Une sortie apparaît ici dès qu’un véhicule quitte le stationnement par une borne de sortie.');
    expect(hint.className).toContain('muted');
    expect(screen.queryByRole('list')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'English' }));

    expect(await screen.findByText('No exits in 30 days')).toBeDefined();
    expect(screen.getByText('An exit appears here as soon as a vehicle leaves the lot through an exit terminal.')).toBeDefined();
  });

  it('puts the help text in the 60ch lead measure', async () => {
    installFakeApi({ signedInAs: sophie });
    renderDashboard({ path: PAGE });
    await rows();

    expect(screen.getByText(/Part des sorties selon/).className).toContain('lead');
  });
});
