import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi, parkingDemo, sophie } from './fakeDashboardApi.ts';
import { OPEN_SESSION_ID, seededSessions } from './fakeSessionData.ts';
import { renderDashboard } from './renderDashboard.tsx';

// #55: a visitor who paid on the web page has no account and so no plate.
function installWebVisitor() {
  const api = installFakeApi({ signedInAs: sophie });
  const visits = seededSessions().get(parkingDemo.id) ?? [];
  api.sessions.set(
    parkingDemo.id,
    visits.map((visit) => (visit.id === OPEN_SESSION_ID ? { ...visit, detail: { ...visit.detail, summary: { ...visit.detail.summary, plate: null } } } : visit)),
  );
}

describe('a session opened from the web page', () => {
  it('is named « Visiteur sans compte » in the list and on its page', async () => {
    installWebVisitor();
    renderDashboard({ path: `/lots/${parkingDemo.id}/sessions` });

    await userEvent.click(await screen.findByRole('link', { name: 'Visiteur sans compte' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Session Visiteur sans compte' })).toBeDefined();
  });
});
