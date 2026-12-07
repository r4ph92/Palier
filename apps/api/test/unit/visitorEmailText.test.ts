import type { WebSessionReceipt } from '@palier/shared-types';
import { describe, expect, it } from 'vitest';
import { entryLinkEmailText, receiptEmailText } from '../../src/domain/webEntries/visitorEmailText.ts';

const LINK = 'https://palier.app/session#token';
// Intl puts no-break spaces in amounts and times; the tests read them as plain spaces.
const NO_BREAK_SPACES = /[\u00a0\u202f]/g;
const spot = { number: 'A-1', levelCode: 'P1', aisleCode: 'A' };
// 18 h 02 to 21 h 17 in Montréal, 4 November 2026 (UTC-5).
const receipt: WebSessionReceipt = {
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

// #58: plain text, French first, no promotion.
describe('visitor email text', () => {
  it('names the spot and the lot in the entry subject, and carries the link in the body', () => {
    const text = entryLinkEmailText({ spot, lotName: 'Parking Démo', url: LINK }, 'fr');

    expect(text.subject).toBe('Votre place A-1 à Parking Démo');
    expect(text.body).toContain(`\n${LINK}\n`);
  });

  it('writes the receipt with the lot times in Montréal, the duration, the amount and the card', () => {
    const text = receiptEmailText(receipt, 'fr');
    const body = text.body.replace(NO_BREAK_SPACES, ' ');

    expect(text.subject).toBe('Reçu Palier : Parking Démo');
    expect(body).toMatch(/Entrée : .*18 h 02/);
    expect(body).toMatch(/Sortie : .*21 h 17/);
    expect(body).toContain('Durée : 3 h 15');
    expect(body).toContain('Payé : 9,75 $ (carte se terminant par 4242)');
    expect(body).not.toContain('Reste dû');
  });

  it('writes the receipt in English with English separators', () => {
    const text = receiptEmailText({ ...receipt, cardLast4: null }, 'en');

    expect(text.subject).toBe('Palier receipt: Parking Démo');
    expect(text.body).toContain('Duration: 3 h 15');
    expect(text.body).toMatch(/Paid: \$9\.75$/m);
  });

  it('adds what the card refused beyond the hold', () => {
    expect(receiptEmailText({ ...receipt, unpaidCents: 1800 }, 'fr').body.replace(NO_BREAK_SPACES, ' ')).toContain('Reste dû : 18,00 $');
  });
});
