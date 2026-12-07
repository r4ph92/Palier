import { checkEntryGate, type EntryGateScan, type EntryGateSources } from '../entries/entryGateChecks.ts';
import { freeSpotCount } from '../occupancy/freeSpotCount.ts';
import type { PricingPolicy } from '../pricing/PricingPolicy.ts';
import type { WalletHoldRequest } from './WalletPayments.ts';
import { WebEntryRefusedError } from './WebEntryRefusedError.ts';

export interface WebEligibleEntry {
  readonly gate: { readonly id: string; readonly lotId: string; readonly lotName: string };
  readonly freeSpotCount: number;
  readonly pricing: PricingPolicy;
  // The daily cap (Q19), held toward the lot's operator.
  readonly hold: WalletHoldRequest;
}

// The app's gate checks, without a driver: the visitor has no plate, card or spot hold to check. Reads only.
export async function checkWebEntry(sources: EntryGateSources, scan: EntryGateScan): Promise<WebEligibleEntry> {
  const { gate, pricing } = await checkEntryGate(sources, scan);
  return {
    gate: { id: gate.id, lotId: gate.lot.id, lotName: gate.lot.name },
    freeSpotCount: freeSpotCount(gate.lot),
    pricing,
    hold: { gateId: gate.id, amountCents: pricing.dailyCapCents, destinationAccountId: gate.lot.operatorStripeAccountId },
  };
}

// A full lot takes no payment; the admission checks the room again under the lot lock.
export function requireFreeSpot(entry: WebEligibleEntry): void {
  if (entry.freeSpotCount === 0) {
    throw new WebEntryRefusedError('LOT_FULL');
  }
}
