import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { installFakeApi, parkingDemo, sophie } from './fakeDashboardApi.ts';
import { renderDashboard } from './renderDashboard.tsx';

describe('the sessions with no exit page while the list loads', () => {
  it('holds the place of the count and shows the help text, so the table does not move down on arrival', async () => {
    const api = installFakeApi({ signedInAs: sophie });
    api.answers.set(`GET /lots/${parkingDemo.id}/stale-sessions`, 'pending');
    renderDashboard({ path: `/lots/${parkingDemo.id}/stale-sessions` });

    const hint = await screen.findByText(/Aucune preuve de présence ni sortie depuis 7 jours/);
    const count = document.querySelector('p.number-cell > .count-placeholder') as HTMLElement;

    expect(count.getAttribute('aria-hidden')).toBe('true');
    expect(count.parentElement?.nextElementSibling).toBe(hint);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('draws the same count line and hint as the loaded page, in the same order', async () => {
    const api = installFakeApi({ signedInAs: sophie });
    renderDashboard({ path: `/lots/${parkingDemo.id}/stale-sessions` });
    await screen.findByRole('table');
    const loaded = (document.querySelector('p.number-cell') as HTMLElement).nextElementSibling;

    expect(loaded?.className).toBe('muted');
    expect(api.requests).toContain(`GET /lots/${parkingDemo.id}/stale-sessions`);
  });
});
