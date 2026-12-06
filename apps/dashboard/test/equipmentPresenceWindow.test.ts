import { describe, expect, it } from 'vitest';
import { enEquipment } from '../src/i18n/enEquipment.ts';
import { frEquipment } from '../src/i18n/frEquipment.ts';
import { interpolate } from '../src/i18n/interpolate.ts';
import { pluralOf } from '../src/i18n/plural.ts';

describe('the presence window in the equipment line', () => {
  it.each([
    [5, 'fr', '5 jours'],
    [7, 'fr', '7 jours'],
    [5, 'en', '5 days'],
    [7, 'en', '7 days'],
  ] as const)('reads %i days in %s as "%s" from the window constant alone', (days, language, expected) => {
    const forms = language === 'fr' ? frEquipment.presenceWindow : enEquipment.presenceWindow;

    expect(pluralOf(forms, days, language)).toBe(expected);
  });

  it('keeps « jours) » and the colon together in French, and has no space before the colon in English', () => {
    expect(interpolate(frEquipment.presenceLine, { days: 'N', value: 'V' })).toBe('Temps de présence moyen (N) : V');
    expect(interpolate(enEquipment.presenceLine, { days: 'N', value: 'V' })).toBe('Average presence time (N): V');
  });
});
