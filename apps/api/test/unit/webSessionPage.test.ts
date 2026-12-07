// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WebOpenSession, WebSessionReceipt } from '@palier/shared-types';
import type { ApiResponse } from '../../src/http/web/page/entryApi.js';
import { openSessionInstead } from '../../src/http/web/page/entryFlow.js';
import type { Language } from '../../src/http/web/page/entryText.js';
import { applySessionLanguage, findSessionPage, renderSession, type SessionPage } from '../../src/http/web/page/sessionRender.js';
import { dateTimeText, sessionTranslations } from '../../src/http/web/page/sessionText.js';

// jsdom's URL refuses Node's file URLs, so the page is found by path.
const PAGE = readFileSync(join(import.meta.dirname, '../../src/http/web/page/session.html'), 'utf8');
const ENTERED_AT = '2026-12-06T13:00:00.000Z';
const openSession: WebOpenSession = {
  kind: 'open',
  lotName: 'Parking Démo',
  spot: { number: 'A-1', levelCode: 'P1', aisleCode: 'A' },
  enteredAt: ENTERED_AT,
  elapsedMinutes: 50,
  amountCents: 300,
  dailyCapCents: 2500,
};
const receipt: WebSessionReceipt = {
  kind: 'receipt',
  lotName: 'Parking Démo',
  enteredAt: ENTERED_AT,
  cardLast4: '4242',
  exitedAt: '2026-12-06T15:10:00.000Z',
  durationMinutes: 130,
  increments: 9,
  incrementCents: 75,
  totalCents: 675,
  capped: false,
  lines: [],
  unpaidCents: 0,
};
const notFound: ApiResponse = { status: 404, body: { statusCode: 404, error: 'SESSION_NOT_FOUND', message: 'No such entry.' } };

// Intl separates the amount from « $ » with a no-break space; the visitor reads a plain space.
function plain(text: string | null): string {
  return (text ?? '').replaceAll('\u00a0', ' ').replaceAll('\u202f', ' ');
}

function loadPage(): void {
  document.documentElement.innerHTML = PAGE.replace(/^<!doctype html>\s*<html lang="fr">/, '').replace(/<\/html>\s*$/, '');
}

function showSession(response: ApiResponse, language: Language = 'fr'): SessionPage {
  loadPage();
  applySessionLanguage(document, language);
  const page = findSessionPage(document);
  renderSession(page, language, response);
  return page;
}

const found = (session: object): ApiResponse => ({ status: 200, body: { session } });
const visible = (element: HTMLElement) => !element.hidden;

// #56: the page the visitor's browser finds its session on, from the cookie alone.
describe('web session page', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('shows Parking Démo, the spot, the entry time, 50 min and 3,00 $ so far', () => {
    const page = showSession(found(openSession));

    expect(page.heading.textContent).toBe('Parking Démo');
    expect(page.spotLine.textContent).toBe('Votre place : A-1 · Palier P1 · Allée A');
    expect(page.enteredAt.textContent).toBe(dateTimeText('fr', ENTERED_AT));
    expect(page.elapsed.textContent).toBe('50 min');
    expect(plain(page.amount.textContent)).toBe('3,00 $');
    expect(plain(page.dailyCap.textContent)).toBe('Jamais plus de 25,00 $ par jour.');
    expect(visible(page.open)).toBe(true);
    expect(visible(page.receipt)).toBe(false);
  });

  it('counts hours past the first one', () => {
    const page = showSession(found({ ...openSession, elapsedMinutes: 130, amountCents: 675 }));

    expect(page.elapsed.textContent).toBe('2 h 10 min');
  });

  it('shows the receipt once the session is closed', () => {
    const page = showSession(found(receipt));

    expect(page.heading.textContent).toBe('Parking Démo');
    expect(page.receiptExitedAt.textContent).toBe(dateTimeText('fr', receipt.exitedAt));
    expect(page.receiptDuration.textContent).toBe('2 h 10 min');
    expect(plain(page.receiptTotal.textContent)).toBe('6,75 $');
    expect(page.receiptCard.textContent).toBe('•••• 4242');
    expect(visible(page.receiptUnpaid)).toBe(false);
    expect(visible(page.receipt)).toBe(true);
    expect(visible(page.open)).toBe(false);
  });

  it('says what is still owed when the card refused part of a long stay', () => {
    const page = showSession(found({ ...receipt, unpaidCents: 1200 }));

    expect(plain(page.receiptUnpaid.textContent)).toBe('Reste dû : 12,00 $');
    expect(visible(page.receiptUnpaid)).toBe(true);
  });

  it('says the session ended when there is no receipt to show', () => {
    const page = showSession(found({ kind: 'ended', lotName: 'Parking Démo' }));

    expect(page.heading.textContent).toBe('Session terminée');
    expect(page.hint.textContent).toBe('Parking Démo · aucun reçu à afficher pour l’instant.');
  });

  it('shows « Session introuvable » and nothing about any session', () => {
    const page = showSession(notFound);

    expect(page.heading.textContent).toBe('Session introuvable');
    expect(visible(page.open)).toBe(false);
    expect(visible(page.receipt)).toBe(false);
    expect(document.querySelector('main')?.textContent).not.toMatch(/A-1|\$/);
  });

  it('reads « Session not found » on an English browser', () => {
    const page = showSession(notFound, 'en');

    expect(document.documentElement.lang).toBe('en');
    expect(page.heading.textContent).toBe('Session not found');
    expect(page.hint.textContent).toBe(sessionTranslations.en.notFoundHint);
  });

  it('reads entirely in English on an English browser', () => {
    showSession(found(openSession), 'en');

    expect(document.title).toBe('My session — Palier');
    for (const element of document.querySelectorAll('[data-text]:not(#heading)')) {
      expect(Object.values(sessionTranslations.en)).toContain(element.textContent);
    }
  });

  it('has the same keys in French and English', () => {
    expect(Object.keys(sessionTranslations.en).sort()).toEqual(Object.keys(sessionTranslations.fr).sort());
  });

  it('asks only for this browser’s session when the link carries a spot number, and shows « Session introuvable »', async () => {
    loadPage();
    window.history.replaceState({}, '', '/session/A-1?spot=A-1');
    vi.stubGlobal('navigator', { languages: ['fr-CA'] });
    const fetchStub = vi.fn<(url: string) => Promise<Response>>(() => Promise.resolve(new Response(JSON.stringify(notFound.body), { status: 404 })));
    vi.stubGlobal('fetch', fetchStub);

    await import('../../src/http/web/page/sessionPage.js');

    expect(fetchStub.mock.calls.map(([url]) => url)).toEqual(['/v1/web/session']);
    expect(document.getElementById('heading')?.textContent).toBe('Session introuvable');
  });
});

describe('web entry page scanned again', () => {
  it('goes to the session page when this browser has a session open in this lot', () => {
    const navigate = vi.fn();

    expect(openSessionInstead({ openSessionHere: true }, navigate)).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/session');
  });

  it('stays on the entry when it has none', () => {
    const navigate = vi.fn();

    expect(openSessionInstead({ openSessionHere: false }, navigate)).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });
});
