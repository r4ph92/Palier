// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderNoEntry, renderQuote } from '../../src/http/web/page/entryRender.js';
import { translations } from '../../src/http/web/page/entryText.js';
import { parkingDemoQuote, showPage, visible, within } from './fakes/webEntryPage.ts';

describe('web entry page privacy notice (#297)', () => {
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

});
