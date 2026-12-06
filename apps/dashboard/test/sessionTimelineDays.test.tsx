import type { DashboardSessionDetail, TimelineEntry } from '@palier/shared-types';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { formatClockTimeWithSeconds } from '../src/i18n/formatNumbers.ts';
import { installFakeApi, parkingDemo, sophie } from './fakeDashboardApi.ts';
import { OPEN_SESSION_ID } from './fakeSessionData.ts';
import { frenchLeftOnEnglishPage } from './frenchLeft.ts';
import { renderDashboard } from './renderDashboard.tsx';

type LocalStep = readonly [day: number, hour: number, minute: number, kind: TimelineEntry['kind']];

const stepAtLocal = ([day, hour, minute, kind]: LocalStep, index: number): TimelineEntry => ({
  step: index + 1,
  kind,
  occurredAt: new Date(2026, 10, day, hour, minute, 2).toISOString(),
  details: {},
});

async function openTimeline(steps: readonly LocalStep[]) {
  const api = installFakeApi({ signedInAs: sophie });
  const visit = api.sessions.get(parkingDemo.id)?.find(({ id }) => id === OPEN_SESSION_ID);
  const timeline = steps.map(stepAtLocal);
  api.sessions.set(parkingDemo.id, [{ id: OPEN_SESSION_ID, detail: { ...(visit?.detail as DashboardSessionDetail), timeline } }]);
  renderDashboard({ path: `/lots/${parkingDemo.id}/sessions/${OPEN_SESSION_ID}` });
  await screen.findByRole('heading', { level: 2, name: /Déroulement|Timeline/ });
}

const timeElements = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.timeline-time')];
const daysShown = (): (string | null)[] => timeElements().map((time) => time.querySelector('.timeline-day')?.textContent ?? null);

describe('the dates of the steps of a session over several days', () => {
  beforeEach(() => window.localStorage.clear());

  it('dates the presence confirmation a week after the entry, before its time with the seconds', async () => {
    await openTimeline([[9, 8, 15, 'ENTRY_SCANNED'], [16, 10, 2, 'PRESENCE_CONFIRMED']]);

    const confirmation = timeElements()[1];
    expect(daysShown()).toEqual([null, '16 novembre']);
    expect(confirmation?.textContent).toBe(`16 novembre${formatClockTimeWithSeconds(new Date(2026, 10, 16, 10, 2, 2), 'fr')}`);
    expect(confirmation?.querySelector('.timeline-day')?.nextSibling?.textContent).toBe(formatClockTimeWithSeconds(new Date(2026, 10, 16, 10, 2, 2), 'fr'));
  });

  it('dates the first step after midnight only, the next steps of that day keep their time alone', async () => {
    await openTimeline([[9, 23, 50, 'ENTRY_SCANNED'], [10, 0, 5, 'PARKING_CONFIRMED'], [10, 0, 30, 'PRESENCE_CONFIRMED']]);

    expect(daysShown()).toEqual([null, '10 novembre', null]);
  });

  it('dates no step of a session held in one day', async () => {
    await openTimeline([[9, 8, 15, 'ENTRY_SCANNED'], [9, 8, 16, 'ENTRY_LOOP_CLOSED'], [9, 17, 40, 'EXIT_LOOP_CLOSED']]);

    expect(daysShown()).toEqual([null, null, null]);
  });

  it('dates a step of a kind the page does not name, and renders without error', async () => {
    await openTimeline([[9, 8, 15, 'ENTRY_SCANNED'], [12, 9, 0, 'UNKNOWN']]);

    expect(screen.getByText('Autre étape')).toBeDefined();
    expect(daysShown()).toEqual([null, '12 novembre']);
  });

  it('writes the date in English without French left on the page', async () => {
    window.localStorage.setItem('palier.language', 'en');
    await openTimeline([[9, 8, 15, 'ENTRY_SCANNED'], [16, 10, 2, 'PRESENCE_CONFIRMED']]);

    expect(daysShown()).toEqual([null, 'November 16']);
    expect(frenchLeftOnEnglishPage()).toEqual([]);
  });
});
