import type { frPricingHistory } from './frPricingHistory.ts';

export const enPricingHistory: typeof frPricingHistory = {
  title: 'Pricing history',
  listLabel: 'Pricing changes, newest first',
  loading: 'Loading the pricing history…',
  empty: 'No pricing change recorded.',
  previous: 'Before',
  next: 'After',
  none: 'No pricing',
  summary: '%{rate}, cap %{dailyCap}, %{holdQuota}',
};
