import type { DashboardStaleSession } from '@palier/shared-types';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi, parkingDemo, sophie } from './fakeDashboardApi.ts';
import { renderDashboard } from './renderDashboard.tsx';

function flaggedSessions(total: number): DashboardStaleSession[] {
  return Array.from({ length: total }, (_, index) => ({
    id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    plate: `TST ${index}`,
    spot: { number: `A-${index}`, levelCode: 'P1', aisleCode: 'A' },
    lastProofAt: '2026-11-01T09:00:00.000Z',
    lastProofKind: 'ENTRY',
    flaggedAt: '2026-11-08T09:00:00.000Z',
  }));
}

async function openWith(total: number) {
  const api = installFakeApi({ signedInAs: sophie });
  api.staleSessions.set(parkingDemo.id, flaggedSessions(total));
  renderDashboard({ path: `/lots/${parkingDemo.id}/stale-sessions` });
  await screen.findByRole('table');
}

describe('the count of the sessions with no exit', () => {
  it('says the first 200 sessions, oldest first, once the list is full', async () => {
    await openWith(200);

    expect(screen.getByText('Les 200 premières sessions sans sortie, les plus anciennes d’abord')).toBeDefined();
  });

  it('keeps the plain count at 199 sessions', async () => {
    await openWith(199);

    expect(screen.getByText('199 sessions sans sortie')).toBeDefined();
  });

  it('says it in English, with no French left, once the list is full', async () => {
    await openWith(200);

    await userEvent.click(screen.getByRole('button', { name: 'English' }));

    expect(screen.getByText('The first 200 sessions with no exit, oldest first')).toBeDefined();
  });
});
