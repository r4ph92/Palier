import type { DashboardLotDetails } from '@palier/shared-types';
import type { LotDraft } from '@palier/shared-types/lotDraft';
import type { LotPricingChange, LotPricingSettings } from '@palier/shared-types/lotPricing';

export interface PricingAuthor {
  readonly userId: string;
  readonly name: string;
}

export interface LotPricingUpdate {
  readonly lotId: string;
  readonly pricing: LotPricingSettings;
  readonly changedBy: PricingAuthor;
}

// Every statement names the operator, so a member only ever reads or changes a lot of their own operator.
export interface LotSetupRepository {
  // Offline, without pricing, with the next beacon major of the platform.
  createLot(operatorId: string, draft: LotDraft): Promise<DashboardLotDetails>;
  // Null when the operator has no lot with this id. A history line is written with the change, and only when a value differs.
  updateLotPricing(operatorId: string, update: LotPricingUpdate): Promise<DashboardLotDetails | null>;
  findLotDetailsOfOperator(operatorId: string, lotId: string): Promise<DashboardLotDetails | null>;
  // Newest first; null when the operator has no lot with this id.
  listPricingChangesOfOperator(operatorId: string, lotId: string): Promise<readonly LotPricingChange[] | null>;
}
