// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { WebSessionReceipt } from '@palier/shared-types';
import { leaveInstead } from '../../src/http/web/page/entryFlow.js';
import type { Language } from '../../src/http/web/page/entryText.js';
import { applySessionLanguage, findSessionPage, renderSession, type SessionPage } from '../../src/http/web/page/sessionRender.js';
import { sessionTranslations } from '../../src/http/web/page/sessionText.js';
import { QR, ScriptedApi, showPage, visible } from './fakes/webEntryPage.ts';

const SESSION_PAGE = readFileSync(join(import.meta.dirname, '../../src/http/web/page/session.html'), 'utf8');
const APP_OFFER_FR = 'Avec l’app : places libres avant de partir, place garantie 15 min, sortie sans geste';
const notAnEntry = { status: 409, body: { error: 'NOT_AN_ENTRY_GATE' } };
const receipt975: WebSessionReceipt = {
  kind: 'receipt',
  lotName: 'Parking Démo',
  enteredAt: '2026-11-04T23:02:00.000Z',
  cardLast4: '4242',
  exitedAt: '2026-11-05T02:17:00.000Z',
  durationMinutes: 195,
  increments: 13,
  incrementCents: 75,
  totalCents: 975,
  capped: false,
  lines: [],
  unpaidCents: 0,
};

function plain(text: string | null): string {
  return (text ?? '').replaceAll(' ', ' ').replaceAll(' ', ' ');
}

function showSession(session: object, language: Language = 'fr'): SessionPage {
  document.documentElement.innerHTML = SESSION_PAGE.replace(/^<!doctype html>\s*<html lang="fr">/, '').replace(/<\/html>\s*$/, '');
  applySessionLanguage(document, language);
  const page = findSessionPage(document);
  renderSession(page, language, { status: 200, body: { session } });
  return page;
}

async function scanExit(answer: { status: number; body: Record<string, unknown> }, language: Language = 'fr') {
  const page = showPage(language);
  const api = new ScriptedApi();
  api.left = answer;
  const navigate = vi.fn<(path: string) => void>();
  const handled = await leaveInstead(notAnEntry, { api, qrContent: QR, page, language, navigate });
  return { page, api, navigate, handled };
}

// #57: the exit terminal's QR opens the same page as the entry's; this browser's session leaves and its receipt shows.
describe('web exit page', () => {
  it('leaves with the scanned QR and goes to the session page for the receipt', async () => {
    const { api, navigate, handled } = await scanExit({ status: 200, body: { session: receipt975 } });

    expect(handled).toBe(true);
    expect(api.exits).toEqual([QR]);
    expect(navigate).toHaveBeenCalledWith('/session');
  });

  it('leaves nothing to an entry terminal: the quote answered, so the page offers the entry', async () => {
    const api = new ScriptedApi();
    const navigate = vi.fn<(path: string) => void>();

    const handled = await leaveInstead({ status: 200, body: {} }, { api, qrContent: QR, page: showPage(), language: 'fr', navigate });

    expect(handled).toBe(false);
    expect(api.exits).toEqual([]);
  });

  it.each([
    ['SESSION_NOT_FOUND', 404, 'Nous ne retrouvons pas votre session. Utilisez le lien reçu par courriel ou texto ou votre passe Wallet, ou appelez le personnel (interphone).'],
    ['QR_NOT_THIS_LOT', 409, 'Ce QR n’appartient pas au parking de votre session'],
  ])('says why on %s, offers no payment and stays on the page', async (error, status, message) => {
    const { page, navigate } = await scanExit({ status, body: { error } });

    expect(page.lotName.textContent).toBe(message);
    expect(visible(page.payment)).toBe(false);
    expect(visible(page.quote)).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('says the network failed when the exit got no answer', async () => {
    const { page } = await scanExit({ status: 0, body: {} });

    expect(page.lotName.textContent).toBe('Connexion impossible. Vérifiez le réseau, puis réessayez.');
  });

  it('reads the refusal in English on an English browser', async () => {
    const { page } = await scanExit({ status: 404, body: { error: 'SESSION_NOT_FOUND' } }, 'en');

    expect(page.lotName.textContent).toBe('We cannot find your session. Use the link you received by email or text or your Wallet pass, or call staff (intercom).');
  });
});

describe('session page after the exit', () => {
  it('shows the 9,75 $ receipt and what the app adds, with a link to install it', () => {
    const page = showSession(receipt975);

    expect(plain(page.receiptTotal.textContent)).toBe('9,75 $');
    expect(page.receiptDuration.textContent).toBe('3 h 15 min');
    expect(visible(page.appOffer)).toBe(true);
    expect(page.appOffer.querySelector('p')?.textContent).toBe(APP_OFFER_FR);
    expect(page.appOffer.querySelector('a')?.getAttribute('href')).toBe('https://palier.app/app');
  });

  it('says « Barrière ouverte — votre reçu suivra » when Stripe could not be reached', () => {
    const page = showSession({ kind: 'receipt-pending', lotName: 'Parking Démo' });

    expect(page.heading.textContent).toBe('Barrière ouverte — votre reçu suivra');
    expect(page.hint.textContent).toBe('Parking Démo');
    expect(visible(page.receipt)).toBe(false);
    expect(visible(page.appOffer)).toBe(true);
  });

  it('keeps the offer away from a session still open', () => {
    const page = showSession({ kind: 'open', lotName: 'Parking Démo', spot: { number: 'A-1', levelCode: 'P1', aisleCode: 'A' }, enteredAt: receipt975.enteredAt, elapsedMinutes: 5, amountCents: 75, dailyCapCents: 2500 });

    expect(visible(page.appOffer)).toBe(false);
  });

  it('shows the receipt entirely in English on an English browser', () => {
    const page = showSession(receipt975, 'en');

    expect(plain(page.receiptTotal.textContent)).toBe('$9.75');
    for (const element of document.querySelectorAll('[data-text]:not(#heading)')) {
      expect(Object.values(sessionTranslations.en)).toContain(element.textContent);
    }
    expect(page.appOffer.textContent).toContain(sessionTranslations.en.appOffer);
  });
});
