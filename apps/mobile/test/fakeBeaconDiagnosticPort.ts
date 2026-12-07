import type { BeaconDiagnosticPort, RangingEvent, StatusEvent, Subscription } from '../src/dev/beaconDiagnostic/beaconDiagnosticPort';
import type { RangedBeacon } from '../src/dev/beaconDiagnostic/nearestAisle';

type Listener = ((event: RangingEvent) => void) | ((event: StatusEvent) => void);

// Stands in for the Swift module: records the commands and lets a test emit callbacks.
export class FakeBeaconDiagnosticPort implements BeaconDiagnosticPort {
  readonly commands: string[] = [];
  private readonly listeners = new Map<string, Set<Listener>>();

  failure: Error | null = null;
  journal: StatusEvent[] = [];
  journalFailure: Error | null = null;

  start(uuid: string, major: number): Promise<void> {
    this.commands.push(`start ${uuid} ${major}`);
    return this.failure === null ? Promise.resolve() : Promise.reject(this.failure);
  }

  stop(): Promise<void> {
    this.commands.push('stop');
    return Promise.resolve();
  }

  stopKeepAlive(): Promise<void> {
    this.commands.push('stopKeepAlive');
    return Promise.resolve();
  }

  readJournal(): Promise<readonly StatusEvent[]> {
    return this.journalFailure === null ? Promise.resolve(this.journal) : Promise.reject(this.journalFailure);
  }

  addListener(event: 'onRanging', listener: (event: RangingEvent) => void): Subscription;
  addListener(event: 'onStatus', listener: (event: StatusEvent) => void): Subscription;
  addListener(event: string, listener: Listener): Subscription {
    const set = this.listeners.get(event) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(event, set);
    return { remove: () => set.delete(listener) };
  }

  listenerCount(): number {
    return [...this.listeners.values()].reduce((count, set) => count + set.size, 0);
  }

  range(at: number, beacons: readonly Partial<RangedBeacon>[]): void {
    const event: RangingEvent = {
      at,
      beacons: beacons.map((beacon) => ({ major: 1, minor: 1, proximity: 'near', accuracy: 2, rssi: -70, ...beacon })),
    };
    this.listeners.get('onRanging')?.forEach((listener) => (listener as (event: RangingEvent) => void)(event));
  }

  status(at: number, text: string): void {
    this.listeners.get('onStatus')?.forEach((listener) => (listener as (event: StatusEvent) => void)({ at, text }));
  }
}
