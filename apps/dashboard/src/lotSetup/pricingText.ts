import type { LotPricingSettings, TariffPolicy } from '@palier/shared-types';
import { formatMoney, NO_BREAK_SPACE } from '@palier/shared-types/money';
import type { Dictionary } from '../i18n/fr.ts';
import { interpolate } from '../i18n/interpolate.ts';
import type { Language } from '../i18n/LanguageContext.tsx';
import { pluralOf } from '../i18n/plural.ts';

// The minute symbol reads the same in both languages, kept with its number on one line.
function durationOf(minutes: number): string {
  return `${minutes}${NO_BREAK_SPACE}min`;
}

// « 1,00 $ par 20 min »
export function rateOf(pricing: TariffPolicy, text: Dictionary, language: Language): string {
  return interpolate(text.pricing.rate, { amount: formatMoney(pricing.incrementCents, language), duration: durationOf(pricing.incrementMinutes) });
}

// « 1,00 $ par 20 min, plafond 18,00 $, 4 garanties »: one pricing on one line of the history.
export function pricingSummaryOf(pricing: LotPricingSettings, text: Dictionary, language: Language): string {
  return interpolate(text.pricingHistory.summary, {
    rate: rateOf(pricing, text, language),
    dailyCap: formatMoney(pricing.dailyCapCents, language),
    holdQuota: pluralOf(text.pricing.holdQuota, pricing.holdQuota, language),
  });
}
