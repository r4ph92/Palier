import { isSamePricing, type LotPricingChange, type LotPricingSettings } from '@palier/shared-types/lotPricing';
import type { DashboardLotDetails } from '@palier/shared-types';
import { type FakeApiState, type FakeResponse, refused } from './fakeDashboardData.ts';

const PRICING_PATH = /^PUT \/lots\/([^/]+)\/pricing$/;
const HISTORY_PATH = /^GET \/lots\/([^/]+)\/pricing-history$/;
const FIRST_CHANGE_AT = Date.parse('2026-12-02T14:00:00Z');
const ONE_MINUTE = 60_000;

interface PricingContext {
  readonly state: FakeApiState;
  readonly lots: DashboardLotDetails[];
}

export function isPricingRequest(request: string): boolean {
  return PRICING_PATH.test(request) || HISTORY_PATH.test(request);
}

// As in the API: a change records who made it and the values before it, and the same values again record nothing.
export function routePricing({ state, lots }: PricingContext, request: string, body: Record<string, unknown>): FakeResponse {
  const historyLotId = HISTORY_PATH.exec(request)?.[1];
  if (historyLotId !== undefined) {
    const owned = lots.some(({ id }) => id === historyLotId);
    return owned ? { status: 200, body: state.pricingHistory.get(historyLotId) ?? [] } : refused(404, 'LOT_NOT_FOUND');
  }
  return setPricing({ state, lots }, PRICING_PATH.exec(request)?.[1] ?? '', body as unknown as LotPricingSettings);
}

function setPricing({ state, lots }: PricingContext, lotId: string, pricing: LotPricingSettings): FakeResponse {
  const index = lots.findIndex(({ id }) => id === lotId);
  const lot = lots[index];
  if (lot === undefined) {
    return refused(404, 'LOT_NOT_FOUND');
  }
  if (!isSamePricing(lot.pricing, pricing)) {
    recordChange(state, lotId, { previous: lot.pricing, next: pricing });
  }
  lots[index] = { ...lot, pricing };
  return { status: 200, body: lots[index] };
}

function recordChange(state: FakeApiState, lotId: string, values: Pick<LotPricingChange, 'previous' | 'next'>): void {
  const user = state.me?.user;
  const earlier = state.pricingHistory.get(lotId) ?? [];
  const changedAt = new Date(FIRST_CHANGE_AT + ONE_MINUTE * earlier.length).toISOString();
  const change = { ...values, changedAt, changedBy: `${user?.firstName ?? ''} ${user?.lastName ?? ''}` };
  state.pricingHistory.set(lotId, [change, ...earlier]);
}
