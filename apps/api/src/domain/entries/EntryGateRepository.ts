import type { GateKind } from '@palier/shared-types';

export type GateIntegrationKind = 'DRY_CONTACT' | 'ACCESS_CONTROL_API' | 'SIMULATED';

export interface EntryGateLot {
  readonly id: string;
  readonly name: string;
  readonly isOnline: boolean;
  readonly dailyCapCents: number | null;
  // The lot's jsonb policy as stored, read by parsePricingPolicy.
  readonly pricingPolicy: unknown;
  readonly capacity: number;
  readonly vehicleCount: number;
  readonly heldSpotCount: number;
  readonly assignedSpotCount: number;
  // Live AVAILABLE spots: the web page shows the same free count as the app's lot list.
  readonly availableSpotCount: number;
  readonly operatorStripeAccountId: string | null;
}

export interface EntryGate {
  readonly id: string;
  readonly kind: GateKind;
  readonly integrationKind: GateIntegrationKind;
  readonly qrSecret: string | null;
  readonly lastHeartbeatAt: Date | null;
  readonly lot: EntryGateLot;
}

export interface EntryGateRepository {
  findGate(gateId: string): Promise<EntryGate | null>;
}
