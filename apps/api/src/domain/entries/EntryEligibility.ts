import { findDriverPrerequisites, type DriverPrerequisites, type DriverPrerequisiteSources } from '../drivers/driverPrerequisites.ts';
import { hasRoomForAnotherVehicle } from '../occupancy/hasRoomForAnotherVehicle.ts';
import type { PricingPolicy } from '../pricing/PricingPolicy.ts';
import type { SpotHoldRepository, UsableSpotHoldQuery } from '../spotHolds/SpotHoldRepository.ts';
import type { EntryGate } from './EntryGateRepository.ts';
import type { ParkingSessionRepository } from './ParkingSessionRepository.ts';
import { EntryRefusedError } from './EntryRefusedError.ts';
import { checkEntryGate, type EntryGateSources } from './entryGateChecks.ts';

export interface EntryEligibilityDependencies extends DriverPrerequisiteSources, EntryGateSources {
  readonly spotHolds: Pick<SpotHoldRepository, 'hasUsableSpotHold'>;
  readonly sessions: Pick<ParkingSessionRepository, 'hasOpeningEntry'>;
}

export interface EntryAttempt {
  readonly driverId: string;
  readonly qrContent: string;
  readonly now: Date;
}

export interface EligibleEntry {
  readonly driverId: string;
  readonly now: Date;
  readonly gate: { readonly id: string; readonly lotId: string; readonly lotName: string };
  readonly vehicle: DriverPrerequisites['vehicle'];
  readonly payment: {
    readonly customerId: string;
    readonly paymentMethodId: string;
    readonly amountCents: number;
    readonly destinationAccountId: string | null;
  };
  // Written on the session so its receipt names the card that paid, even if the driver changes cards later.
  readonly cardLast4: string | null;
  readonly pricing: PricingPolicy;
}

// Every check reads only: nothing is written before the entry is known to be possible.
export class EntryEligibility {
  readonly #dependencies: EntryEligibilityDependencies;

  constructor(dependencies: EntryEligibilityDependencies) {
    this.#dependencies = dependencies;
  }

  async check({ driverId, qrContent, now }: EntryAttempt): Promise<EligibleEntry> {
    const { gate, pricing } = await checkEntryGate(this.#dependencies, { qrContent, now });
    await this.#requireRoom({ driverId, lotId: gate.lot.id, now }, gate);
    const prerequisites = await this.#driverPrerequisites(driverId);
    return eligibleEntryOf({ driverId, now }, { gate, pricing, prerequisites });
  }

  // A live hold already counts in the lot's held spots, and her own admitted entry in its assigned spots: either is the driver's room,
  // whatever else filled the lot. The admission then hands that entry back or refuses ALREADY_INSIDE (decideRepeatedScan, #110).
  async #requireRoom(holder: UsableSpotHoldQuery, gate: EntryGate): Promise<void> {
    if (hasRoomForAnotherVehicle(gate.lot)) {
      return;
    }
    const { spotHolds, sessions } = this.#dependencies;
    if (await spotHolds.hasUsableSpotHold(holder)) {
      return;
    }
    if (!(await sessions.hasOpeningEntry(holder.driverId, holder.lotId))) {
      throw new EntryRefusedError('LOT_FULL');
    }
  }

  async #driverPrerequisites(driverId: string): Promise<DriverPrerequisites> {
    const prerequisites = await findDriverPrerequisites(this.#dependencies, driverId);
    if (prerequisites === null) {
      throw new EntryRefusedError('PREREQUISITES_MISSING');
    }
    return prerequisites;
  }
}

interface EntryFacts {
  readonly gate: EntryGate;
  readonly pricing: PricingPolicy;
  readonly prerequisites: DriverPrerequisites;
}

function eligibleEntryOf({ driverId, now }: Omit<EntryAttempt, 'qrContent'>, { gate, pricing, prerequisites }: EntryFacts): EligibleEntry {
  return {
    driverId,
    now,
    gate: { id: gate.id, lotId: gate.lot.id, lotName: gate.lot.name },
    vehicle: prerequisites.vehicle,
    payment: {
      customerId: prerequisites.customerId,
      paymentMethodId: prerequisites.paymentMethodId,
      amountCents: pricing.dailyCapCents,
      destinationAccountId: gate.lot.operatorStripeAccountId,
    },
    pricing,
    cardLast4: prerequisites.cardLast4,
  };
}
