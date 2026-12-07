import type { DashboardErrorCode } from '@palier/shared-types';

export type DashboardHttpRefusalReason = Extract<DashboardErrorCode, 'UNAUTHORIZED' | 'CSRF_HEADER_MISSING' | 'TOO_MANY_LOTS' | 'TOO_MANY_PRICING_CHANGES' | 'TOO_MANY_KEY_REGENERATIONS' | 'TOO_MANY_SPOT_SERVICE_CHANGES' | 'TOO_MANY_MINOR_CHANGES' | 'TOO_MANY_AISLE_REMOVALS' | 'TOO_MANY_LEVEL_REMOVALS'>;

const MESSAGES: Readonly<Record<DashboardHttpRefusalReason, string>> = {
  UNAUTHORIZED: 'Sign in to the dashboard first.',
  CSRF_HEADER_MISSING: 'This request must come from the dashboard.',
  TOO_MANY_LOTS: 'Too many lots created in a short time. Try again in an hour.',
  TOO_MANY_PRICING_CHANGES: 'Too many pricing changes in a short time. Try again in a few minutes.',
  TOO_MANY_KEY_REGENERATIONS: 'Too many key regenerations in a short time. Try again in a few minutes.',
  TOO_MANY_SPOT_SERVICE_CHANGES: 'Too many service changes in a short time. Try again in a few minutes.',
  TOO_MANY_MINOR_CHANGES: 'Too many beacon minor changes in a short time. Try again in a few minutes.',
  TOO_MANY_AISLE_REMOVALS: 'Too many aisle removals in a short time. Try again in a few minutes.',
  TOO_MANY_LEVEL_REMOVALS: 'Too many level removals in a short time. Try again in a few minutes.',
};

// Refusals of the request itself (no session, missing header, too many creations), kept apart from the business refusals of the domain.
export class DashboardHttpRefusal extends Error {
  readonly reason: DashboardHttpRefusalReason;

  constructor(reason: DashboardHttpRefusalReason) {
    super(MESSAGES[reason]);
    this.name = 'DashboardHttpRefusal';
    this.reason = reason;
  }
}
