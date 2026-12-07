// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ApiResponse, EntryApi } from '../../src/http/web/page/entryApi.js';
import { payAndEnter, type Checkout } from '../../src/http/web/page/entryFlow.js';
import { applyLanguage, findEntryPage, renderNoEntry, renderQuote, type EntryPage } from '../../src/http/web/page/entryRender.js';
import { translations, type Language } from '../../src/http/web/page/entryText.js';

// jsdom's URL refuses Node's file URLs, so the page is found by path.
const PAGE = readFileSync(join(import.meta.dirname, '../../src/http/web/page/entry.html'), 'utf8');
const QR = 'palier1.gate.signature';
const parkingDemoQuote = {
  lotName: 'Parking Démo',
  freeSpotCount: 10,
  tariff: { incrementCents: 75, incrementMinutes: 15, dailyCapCents: 2500 },
  holdCents: 2500,
  checkout: { kind: 'simulated' },
  openSessionHere: false,
} as const;
const prepared: ApiResponse = { status: 200, body: { paymentIntentId: 'pi_visitor', clientSecret: 'pi_visitor_secret' } };
const admitted: ApiResponse = { status: 201, body: { spot: { number: 'A-1', levelCode: 'P1', aisleCode: 'A' }, barrierOpened: true } };

class ScriptedApi implements EntryApi {
  readonly entries: string[] = [];
  prepared: ApiResponse = prepared;
  entered: ApiResponse[] = [admitted];

  quote(): Promise<ApiResponse> {
    return Promise.resolve({ status: 200, body: { ...parkingDemoQuote } });
  }

  prepare(): Promise<ApiResponse> {
    return Promise.resolve(this.prepared);
  }

  enter(_qrContent: string, paymentIntentId: string): Promise<ApiResponse> {
    this.entries.push(paymentIntentId);
    return Promise.resolve(this.entered.shift() ?? { status: 0, body: {} });
  }
}

function checkout(confirmError: string | null = null): Checkout & { abandoned: number; confirmed: (string | null)[] } {
  const scripted = {
    abandoned: 0,
    confirmed: [] as (string | null)[],
    submit: () => Promise.resolve(null),
    confirm: (clientSecret: string | null) => {
      scripted.confirmed.push(clientSecret);
      return Promise.resolve(confirmError);
    },
    abandon: () => {
      scripted.abandoned += 1;
    },
  };
  return scripted;
}

function showPage(language: Language = 'fr'): EntryPage {
  document.documentElement.innerHTML = PAGE.replace(/^<!doctype html>\s*<html lang="fr">/, '').replace(/<\/html>\s*$/, '');
  applyLanguage(document, language);
  const page = findEntryPage(document);
  renderQuote(page, language, parkingDemoQuote);
  return page;
}

const noWait = () => Promise.resolve();
function within<Element extends HTMLElement = HTMLElement>(parent: ParentNode, selector: string): Element {
  const found = parent.querySelector<Element>(selector);
  if (found === null) {
    throw new Error(`Missing ${selector}`);
  }
  return found;
}
const visible = (element: HTMLElement) => !element.hidden;

describe('web entry page', () => {
  let api: ScriptedApi;

  beforeEach(() => {
    api = new ScriptedApi();
  });

  it('shows Parking Démo, its free spots and the hold, and offers the payment', () => {
    const page = showPage();

    expect(page.lotName.textContent).toBe('Parking Démo');
    expect(page.availability.textContent).toBe('10 places libres');
    expect(page.hold.textContent?.replaceAll(' ', ' ')).toBe('25,00 $ seront autorisés sur votre carte ; vous ne paierez que le temps réel (0,75 $ par 15 min)');
    expect(visible(page.payment)).toBe(true);
  });

  it('reads the notice above the wallet and the card button, inside the payment block', () => {
    const page = showPage();

    const line = within(page.payment, '.notice > p');
    expect(line.textContent).toBe(translations.fr.noticeLine);
    expect(line.textContent).toContain('Stripe conserve votre moyen de paiement');
    expect(line.textContent).toContain('même au-delà de 24 h');
    expect(line.textContent).toContain('90 jours');
    const following = (target: Element) => line.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING;
    expect(following(within(page.payment, '#wallet'))).toBeTruthy();
    expect(following(within(page.payment, '#card-pay'))).toBeTruthy();
  });

  it('unfolds « Vos renseignements » in place, with what is kept and what is not', () => {
    const page = showPage();
    const details = within<HTMLDetailsElement>(page.payment, 'details');

    expect(details.open).toBe(false);
    expect(within(details, 'summary').textContent).toBe('Vos renseignements');
    within(details, 'summary').click();
    expect(details.open).toBe(true);

    const text = details.textContent ?? '';
    for (const kept of ['heures d’entrée et de sortie', 'place attribuée', 'référence de paiement', 'témoin de 30 jours sur ce navigateur']) {
      expect(text).toContain(kept);
    }
    expect(text).toContain('ni plaque ni compte');
    expect(text).toContain('trouver votre place, à facturer le stationnement');
    expect(text).toContain('conservés 90 jours après votre visite, puis anonymisés');
  });

  it('shows no notice when Parking Démo is full or the QR is refused', () => {
    const full = showPage();
    renderQuote(full, 'fr', { ...parkingDemoQuote, freeSpotCount: 0 });
    expect(visible(full.payment)).toBe(false);

    const refused = showPage();
    renderNoEntry(refused, translations.fr.QR_NOT_RECOGNIZED);
    expect(visible(refused.payment)).toBe(false);
  });

  it('reads the notice entirely in English on an English browser', () => {
    const page = showPage('en');

    expect(page.payment.querySelector('.notice > p')?.textContent).toBe(translations.en.noticeLine);
    expect(page.payment.querySelector('summary')?.textContent).toBe('Your information');
    expect(page.payment.querySelector('details')?.textContent).toContain('Identifying information is kept 90 days after your visit, then anonymized.');
  });

  it('reads « Complet » and offers no payment when Parking Démo is full', () => {
    const page = showPage();

    renderQuote(page, 'fr', { ...parkingDemoQuote, freeSpotCount: 0 });

    expect(page.availability.textContent).toBe('Complet');
    expect(visible(page.payment)).toBe(false);
    expect(visible(page.hold)).toBe(false);
  });

  it('shows « QR non reconnu » in place of a lot, with no payment', () => {
    const page = showPage();

    renderNoEntry(page, translations.fr.QR_NOT_RECOGNIZED);

    expect(page.lotName.textContent).toBe('QR non reconnu');
    expect(visible(page.quote)).toBe(false);
    expect(visible(page.payment)).toBe(false);
  });

  it('reads entirely in English on an English browser', () => {
    const page = showPage('en');

    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe(translations.en.pageTitle);
    for (const element of document.querySelectorAll('[data-text]:not(#lot-name)')) {
      expect(Object.values(translations.en)).toContain(element.textContent);
    }
    expect(page.availability.textContent).toBe('10 free spots');
    expect(page.hold.textContent).toContain('will be authorized on your card');
  });

  it('shows the spot and « Barrière ouverte » once the hold is authorized and the entry admitted', async () => {
    const page = showPage();
    const card = checkout();

    const outcome = await payAndEnter({ api, qrContent: QR, checkout: card, page, language: 'fr', wait: noWait });

    expect(outcome).toBe('admitted');
    expect(card.confirmed).toEqual(['pi_visitor_secret']);
    expect(api.entries).toEqual(['pi_visitor']);
    expect(page.spotLine.textContent).toBe('Votre place : A-1 · Palier P1 · Allée A');
    expect(visible(page.result)).toBe(true);
    expect(page.result.textContent).toContain('Barrière ouverte');
    expect(visible(page.payment)).toBe(false);
    expect(visible(page.quote)).toBe(false);
  });

  it('links to the session page once admitted, so the visitor can find the spot and the amount again', async () => {
    const page = showPage();

    await payAndEnter({ api, qrContent: QR, checkout: checkout(), page, language: 'fr', wait: noWait });

    const link = page.result.querySelector('a');
    expect(link?.getAttribute('href')).toBe('/session');
    expect(link?.textContent).toBe('Voir ma session');
  });

  it('reads « Complet — aucun montant retenu » and offers nothing more when the last spot went after the payment', async () => {
    const page = showPage();
    api.entered = [{ status: 409, body: { error: 'LOT_FULL', holdReleased: true } }];

    const outcome = await payAndEnter({ api, qrContent: QR, checkout: checkout(), page, language: 'fr', wait: noWait });

    expect(outcome).toBe('closed');
    expect(page.status.textContent).toBe('Complet — aucun montant retenu');
    expect(visible(page.payment)).toBe(false);
    expect(visible(page.result)).toBe(false);
  });

  it('keeps the payment offered when the card is declined, and asks for no spot', async () => {
    const page = showPage();

    const outcome = await payAndEnter({ api, qrContent: QR, checkout: checkout('Votre carte a été refusée.'), page, language: 'fr', wait: noWait });

    expect(outcome).toBe('retry');
    expect(page.status.textContent).toBe('Votre carte a été refusée.');
    expect(visible(page.payment)).toBe(true);
    expect(api.entries).toEqual([]);
  });

  it('closes the wallet sheet and says « Complet » when the lot filled before the payment', async () => {
    const page = showPage();
    api.prepared = { status: 409, body: { error: 'LOT_FULL' } };
    const wallet = checkout();

    const outcome = await payAndEnter({ api, qrContent: QR, checkout: wallet, page, language: 'fr', wait: noWait });

    expect(outcome).toBe('closed');
    expect(wallet.abandoned).toBe(1);
    expect(wallet.confirmed).toEqual([]);
    expect(page.status.textContent).toBe('Complet');
  });

  it('sends the same payment again when the entry answer was lost, never a second payment', async () => {
    const page = showPage();
    api.entered = [{ status: 0, body: {} }, admitted];

    const outcome = await payAndEnter({ api, qrContent: QR, checkout: checkout(), page, language: 'fr', wait: noWait });

    expect(outcome).toBe('admitted');
    expect(api.entries).toEqual(['pi_visitor', 'pi_visitor']);
  });

  it('offers nothing more when the entry stays unreachable after the payment', async () => {
    const page = showPage();
    api.entered = [];

    const outcome = await payAndEnter({ api, qrContent: QR, checkout: checkout(), page, language: 'fr', wait: noWait });

    expect(outcome).toBe('closed');
    expect(api.entries).toHaveLength(3);
    expect(page.status.textContent).toBe(translations.fr.unreachable);
    expect(visible(page.payment)).toBe(false);
  });
});
