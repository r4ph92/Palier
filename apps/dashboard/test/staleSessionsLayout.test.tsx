import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { installFakeApi, parkingDemo, sophie } from './fakeDashboardApi.ts';
import { JULIE_STALE_SESSION_ID } from './fakeStaleSessionData.ts';
import { renderDashboard } from './renderDashboard.tsx';

const themeCss = (file: string): string => readFileSync(resolve(import.meta.dirname, '../src/theme', file), 'utf8');
const staleCss = themeCss('staleSessions.css');
const checkCss = themeCss('spotsToCheck.css');

// The declarations of the rule written with exactly this selector.
function ruleOf(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  return start === -1 ? '' : css.slice(start, css.indexOf('}', start));
}

const rowOf = (plate: string): HTMLElement => screen.getByRole('link', { name: plate }).closest('tr') as HTMLElement;

async function openStaleSessions() {
  const api = installFakeApi({ signedInAs: sophie });
  renderDashboard({ path: `/lots/${parkingDemo.id}/stale-sessions` });
  await screen.findByRole('table');
  return api;
}

describe('the sessions with no exit page keeps its layout still (#190)', () => {
  it('AC1: puts a refusal in a box that takes no width of its own, so no column widens', async () => {
    const api = await openStaleSessions();
    api.answers.set(`POST /lots/${parkingDemo.id}/stale-sessions/${JULIE_STALE_SESSION_ID}/presence`, { status: 503, body: { statusCode: 503, error: 'LOT_BUSY', message: 'busy' } });

    await userEvent.click(screen.getByRole('button', { name: 'Véhicule présent, JTR 482' }));

    const alert = await within(rowOf('JTR 482')).findByRole('alert');
    expect(alert.parentElement?.classList.contains('row-refusal')).toBe(true);
    const box = ruleOf(staleCss, '.row-refusal');
    expect(box).toContain('width: 0');
    expect(box).toContain('min-width: 100%');
  });

  it('AC2: says Confirmation… inside the button, whose width is reserved and whose label never wraps', async () => {
    const api = await openStaleSessions();
    api.answers.set(`POST /lots/${parkingDemo.id}/stale-sessions/${JULIE_STALE_SESSION_ID}/presence`, 'pending');

    await userEvent.click(screen.getByRole('button', { name: 'Véhicule présent, JTR 482' }));

    const button = screen.getByRole('button', { name: 'Véhicule présent, JTR 482' });
    expect(button.querySelector('.stable-label > span:first-child')?.textContent).toBe('Confirmation…');
    expect(within(button).getByText('Véhicule présent').getAttribute('aria-hidden')).toBe('true');
    expect(rowOf('JTR 482').querySelector('.check-busy-word')).toBeNull();
    expect(ruleOf(checkCss, '.check-number,\n.check-since,\n.check-action .text-button')).toContain('white-space: nowrap');
  });

  it('AC3: sets both dates and the level code as tabular mono figures that never break', async () => {
    await openStaleSessions();
    const row = rowOf('JTR 482');

    const [lastProof] = Array.from(row.querySelectorAll('.check-reason time'));
    expect(lastProof?.className).toBe('figure no-break');
    expect(within(row.querySelector('.check-place') as HTMLElement).getByText('P1').className).toBe('figure no-break');
    const flagged = row.querySelector('.check-since') as HTMLElement;
    expect(flagged.classList.contains('number-cell')).toBe(true);
    expect(ruleOf(checkCss, '.check-number,\n.check-since,\n.check-action .text-button')).toContain('white-space: nowrap');
  });

  it('AC4: titles the flagged date with Signalée le on stacked rows only, and lines the plate up on wide ones', async () => {
    await openStaleSessions();

    expect(rowOf('JTR 482').querySelector('.flagged-title')?.textContent).toBe('Signalée le ');
    expect(ruleOf(staleCss, '.stale-table .flagged-title')).toContain('display: none');
    expect(staleCss).toMatch(/@media \(max-width: 680px\) \{\s*\.stale-table \.flagged-title \{\s*display: inline;/);
    expect(staleCss).toMatch(/@media \(min-width: 681px\) \{\s*\.stale-table \.check-number \.text-link \{\s*display: inline;\s*min-height: 0;/);
  });

  it('AC4: titles the flagged date Flagged on in English', async () => {
    await openStaleSessions();

    await userEvent.click(screen.getByRole('button', { name: 'English' }));

    expect(rowOf('JTR 482').querySelector('.flagged-title')?.textContent).toBe('Flagged on ');
  });
});
