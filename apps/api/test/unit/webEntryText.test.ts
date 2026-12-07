import { describe, expect, it } from 'vitest';
import { formatMoney, freeSpotsText, holdText, pickLanguage, refusalText, spotText, translations } from '../../src/http/web/page/entryText.js';
import { elementsOptions } from '../../src/http/web/page/stripeCheckout.js';

const parkingDemoQuote = {
  lotName: 'Parking Démo',
  freeSpotCount: 10,
  tariff: { incrementCents: 75, incrementMinutes: 15, dailyCapCents: 2500 },
  holdCents: 2500,
  checkout: { kind: 'stripe', publishableKey: 'pk_test_palier' },
  openSessionHere: false,
} as const;
const a1 = { number: 'A-1', levelCode: 'P1', aisleCode: 'A' };

// Intl separates the amount from « $ » with a no-break space; the visitor reads a plain space.
function plain(text: string): string {
  return text.replaceAll(' ', ' ').replaceAll(' ', ' ');
}

describe('web entry page text', () => {
  it('has the same keys in French and English', () => {
    expect(Object.keys(translations.en).sort()).toEqual(Object.keys(translations.fr).sort());
  });

  it.each([
    [['en-CA', 'fr-CA'], 'en'],
    [['en'], 'en'],
    [['fr-CA', 'en'], 'fr'],
    [['es-MX'], 'fr'],
    [[], 'fr'],
  ])('reads %j as %s', (browserLanguages, language) => {
    expect(pickLanguage(browserLanguages)).toBe(language);
  });

  it('says what the card will hold and what the visitor really pays', () => {
    expect(plain(holdText('fr', parkingDemoQuote))).toBe('25,00 $ seront autorisés sur votre carte ; vous ne paierez que le temps réel (0,75 $ par 15 min)');
    expect(plain(holdText('en', parkingDemoQuote))).toBe('$25.00 will be authorized on your card; you only pay for the time you actually park ($0.75 per 15 min)');
  });

  it.each([
    ['fr', 10, '10 places libres'],
    ['fr', 1, '1 place libre'],
    ['fr', 0, 'Complet'],
    ['en', 10, '10 free spots'],
    ['en', 1, '1 free spot'],
    ['en', 0, 'Full'],
  ] as const)('%s counts %i free spots as « %s »', (language, count, expected) => {
    expect(freeSpotsText(language, count)).toBe(expected);
  });

  it('names the assigned spot, its level and its aisle', () => {
    expect(spotText('fr', a1)).toBe('Votre place : A-1 · Palier P1 · Allée A');
    expect(spotText('en', a1)).toBe('Your spot: A-1 · Level P1 · Aisle A');
  });

  it.each([
    ['fr', { error: 'LOT_FULL', holdReleased: true }, 'Complet — aucun montant retenu'],
    ['fr', { error: 'LOT_FULL' }, 'Complet'],
    ['fr', { error: 'QR_NOT_RECOGNIZED' }, 'QR non reconnu'],
    ['fr', { error: 'LOT_NOT_IN_SERVICE' }, 'Ce parking n’est pas en service'],
    ['en', { error: 'LOT_FULL', holdReleased: true }, 'Full — nothing was held on your card'],
    ['en', { error: 'QR_NOT_RECOGNIZED' }, 'QR code not recognized'],
    ['en', { error: 'LOT_NOT_IN_SERVICE' }, 'This parking is not in service'],
    ['fr', { error: 'hold' }, 'Le paiement est indisponible pour le moment. Réessayez dans un instant.'],
    ['en', {}, 'Payment is unavailable right now. Try again in a moment.'],
  ] as const)('%s reads %j as « %s »', (language, refusal, expected) => {
    expect(refusalText(language, refusal)).toBe(expected);
  });

  it('says when the authorization of a full lot could not be cancelled', () => {
    expect(refusalText('fr', { error: 'LOT_FULL', holdReleased: false })).toContain('n’a pas pu être annulée');
  });

  it('formats amounts the Canadian way in each language', () => {
    expect(plain(formatMoney(2500, 'fr'))).toBe('25,00 $');
    expect(formatMoney(2500, 'en')).toBe('$25.00');
  });
});

describe('Stripe Elements options', () => {
  // Elements confirms only an intent with the same terms as the one the API created: a manual capture saved for off-session use (Q44).
  it('asks for the 25,00 $ hold in CAD, captured later, the card saved for off-session use', () => {
    expect(elementsOptions(parkingDemoQuote, 'fr')).toMatchObject({
      mode: 'payment',
      amount: 2500,
      currency: 'cad',
      captureMethod: 'manual',
      setupFutureUsage: 'off_session',
      paymentMethodTypes: ['card'],
      locale: 'fr',
    });
  });
});
