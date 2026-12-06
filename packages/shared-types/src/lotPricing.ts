import { fieldErrorsOf, isWholeNumberWithin, type FieldErrors } from './fieldErrors.ts';

// 10 000,00 $: above any parking day, and low enough that no card is ever held for an absurd amount (#151).
export const PRICING_MAX_CENTS = 1_000_000;
// Stripe refuses any CAD charge or capture under 0,50 $, so no price may bill less than that.
export const STRIPE_MINIMUM_CENTS = 50;
export const INCREMENT_CENTS_LIMITS = { minimum: STRIPE_MINIMUM_CENTS, maximum: PRICING_MAX_CENTS } as const;
export const INCREMENT_MINUTES_LIMITS = { minimum: 5, maximum: 60 } as const;
// The cap is the amount authorized at entry (Q19).
export const DAILY_CAP_CENTS_LIMITS = { minimum: STRIPE_MINIMUM_CENTS, maximum: PRICING_MAX_CENTS } as const;
export const HOLD_QUOTA_LIMITS = { minimum: 0, maximum: 50 } as const;
export const DEFAULT_HOLD_QUOTA = 3;

// D1: each started increment costs incrementCents, and a day never costs more than dailyCapCents.
export interface TariffPolicy {
  readonly incrementCents: number;
  readonly incrementMinutes: number;
  readonly dailyCapCents: number;
}

// What the pricing form sets: the tariff and the lot's guarantees at once.
export type LotPricingSettings = TariffPolicy & { readonly holdQuota: number };

// The form may send no cap: the rule then answers that it is required.
export type LotPricingRequest = Omit<LotPricingSettings, 'dailyCapCents'> & { readonly dailyCapCents: number | null };

export type PricingField = keyof LotPricingSettings;

export const PRICING_ERROR_CODES = [
  'PRICING_INCREMENT_CENTS_INVALID',
  'PRICING_INCREMENT_MINUTES_INVALID',
  'PRICING_DAILY_CAP_REQUIRED',
  'PRICING_DAILY_CAP_INVALID',
  'PRICING_DAILY_CAP_BELOW_INCREMENT',
  'PRICING_HOLD_QUOTA_INVALID',
] as const;

export type PricingErrorCode = (typeof PRICING_ERROR_CODES)[number];

export type PricingErrors = FieldErrors<PricingField, PricingErrorCode>;

// The one pricing rule, applied by the dashboard before sending and by the API before writing.
export function pricingErrors(pricing: LotPricingRequest): PricingErrors {
  return fieldErrorsOf<PricingField, PricingErrorCode>([
    ['incrementCents', isWholeNumberWithin(pricing.incrementCents, INCREMENT_CENTS_LIMITS) ? null : 'PRICING_INCREMENT_CENTS_INVALID'],
    ['incrementMinutes', isWholeNumberWithin(pricing.incrementMinutes, INCREMENT_MINUTES_LIMITS) ? null : 'PRICING_INCREMENT_MINUTES_INVALID'],
    ['dailyCapCents', dailyCapError(pricing)],
    ['holdQuota', isWholeNumberWithin(pricing.holdQuota, HOLD_QUOTA_LIMITS) ? null : 'PRICING_HOLD_QUOTA_INVALID'],
  ]);
}

function dailyCapError({ dailyCapCents, incrementCents }: LotPricingRequest): PricingErrorCode | null {
  if (dailyCapCents === null) {
    return 'PRICING_DAILY_CAP_REQUIRED';
  }
  if (!isWholeNumberWithin(dailyCapCents, DAILY_CAP_CENTS_LIMITS)) {
    return 'PRICING_DAILY_CAP_INVALID';
  }
  return dailyCapCents < incrementCents ? 'PRICING_DAILY_CAP_BELOW_INCREMENT' : null;
}

// One saved change of a lot's pricing, kept so a disputed tariff can be traced to who set it and when (#152).
export interface LotPricingChange {
  readonly changedAt: string;
  readonly changedBy: string;
  // Null for a lot's first pricing.
  readonly previous: LotPricingSettings | null;
  readonly next: LotPricingSettings;
}

export function isSamePricing(current: LotPricingSettings | null, wanted: LotPricingSettings): boolean {
  if (current === null) {
    return false;
  }
  return (
    current.incrementCents === wanted.incrementCents &&
    current.incrementMinutes === wanted.incrementMinutes &&
    current.dailyCapCents === wanted.dailyCapCents &&
    current.holdQuota === wanted.holdQuota
  );
}
