import type { BeaconPositioningPort, BeaconRanging, RangingSubscription } from './beaconPositioningPort';
import { nearestAisle } from './nearestAisle';
import type { PositioningListener, PositioningModule } from './PositioningModule';

// iOS ranges about once a second: an aisle must be the nearest this many times in a row before the app moves the driver there,
// so a single noisy reading between two beacons does not make « Vous êtes ici » jump.
export const RANGINGS_TO_CHANGE_AISLE = 2;
// The same aisle is sent again this often while the driver stays in it: the exit lane report lives 60 s on the server and
// useExitByBeacon refreshes it every 15 s (decision 029), and a report lost to the network gets another chance.
export const SAME_AISLE_AGAIN_MILLISECONDS = 15_000;

interface Candidate {
  readonly minor: number | null;
  readonly count: number;
}

interface Report {
  readonly minor: number;
  readonly at: number;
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
  #report: Report | null = null;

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
    this.#report = null;
    this.#port.stopRanging().catch(() => undefined);
  }

  keepAlive(): void {}

  flushOfflineQueue(): void {}

  setListener(listener: PositioningListener | null): void {
    this.#listener = listener;
  }

  #range({ at, beacons }: BeaconRanging): void {
    const minor = nearestAisle(beacons, this.#major);
    // A ranging that hears no usable beacon breaks the streak, but keeps the aisle already reported.
    if (minor === null) {
      this.#candidate = NO_CANDIDATE;
      return;
    }
    const count = minor === this.#candidate.minor ? this.#candidate.count + 1 : 1;
    this.#candidate = { minor, count };
    if (count >= RANGINGS_TO_CHANGE_AISLE && this.#isNews(minor, at)) {
      this.#report = { minor, at };
      this.#listener?.onAisleChanged(minor, at);
    }
  }

  #isNews(minor: number, at: number): boolean {
    return this.#report === null || this.#report.minor !== minor || at - this.#report.at >= SAME_AISLE_AGAIN_MILLISECONDS;
  }
}
