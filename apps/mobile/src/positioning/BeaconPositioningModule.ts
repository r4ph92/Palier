import type { BeaconPositioningPort, BeaconRanging, RangingSubscription } from './beaconPositioningPort';
import { nearestAisle } from './nearestAisle';
import type { PositioningListener, PositioningModule } from './PositioningModule';

// iOS ranges about once a second: an aisle must be the nearest this many times in a row before the app moves the driver there,
// so a single noisy reading between two beacons does not make « Vous êtes ici » jump.
export const RANGINGS_TO_CHANGE_AISLE = 2;

interface Candidate {
  readonly minor: number | null;
  readonly count: number;
}

const NO_CANDIDATE: Candidate = { minor: null, count: 0 };

// The bridge contract (docs/pont-natif.md) over the native ranging of #19. Screen on only (decision 055):
// keepAlive and motion are #20, and the offline queue is the app's own (PositioningCore.flushOfflineQueue).
export class BeaconPositioningModule implements PositioningModule {
  readonly #port: BeaconPositioningPort;
  #listener: PositioningListener | null = null;
  #subscription: RangingSubscription | null = null;
  #major = 0;
  #candidate = NO_CANDIDATE;
  #reportedMinor: number | null = null;

  constructor(port: BeaconPositioningPort) {
    this.#port = port;
  }

  startMonitoring(uuid: string, major: number): void {
    this.stopMonitoring();
    this.#major = major;
    this.#subscription = this.#port.addListener('onRanging', (ranging) => this.#range(ranging));
    // Ranging that cannot start leaves the guidance sentence, as a build without the module does.
    this.#port.startRanging(uuid, major).catch(() => undefined);
  }

  stopMonitoring(): void {
    if (this.#subscription === null) {
      return;
    }
    this.#subscription.remove();
    this.#subscription = null;
    this.#candidate = NO_CANDIDATE;
    this.#reportedMinor = null;
    this.#port.stopRanging().catch(() => undefined);
  }

  keepAlive(): void {}

  flushOfflineQueue(): void {}

  setListener(listener: PositioningListener | null): void {
    this.#listener = listener;
  }

  #range({ at, beacons }: BeaconRanging): void {
    const minor = nearestAisle(beacons, this.#major);
    if (minor === null) {
      return;
    }
    const count = minor === this.#candidate.minor ? this.#candidate.count + 1 : 1;
    this.#candidate = { minor, count };
    if (count >= RANGINGS_TO_CHANGE_AISLE && minor !== this.#reportedMinor) {
      this.#reportedMinor = minor;
      this.#listener?.onAisleChanged(minor, at);
    }
  }
}
