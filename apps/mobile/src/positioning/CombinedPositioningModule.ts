import { NullPositioningModule } from './NullPositioningModule';
import type { PositioningListener, PositioningModule } from './PositioningModule';

// Sends every command to each module and lets each of them call the same listener: in a development build on the iPhone,
// the real beacons and the simulated signals of the developer panel both reach the app.
export class CombinedPositioningModule implements PositioningModule {
  readonly #modules: readonly PositioningModule[];

  constructor(modules: readonly PositioningModule[]) {
    this.#modules = modules;
  }

  startMonitoring(uuid: string, major: number): void {
    this.#modules.forEach((module) => module.startMonitoring(uuid, major));
  }

  stopMonitoring(): void {
    this.#modules.forEach((module) => module.stopMonitoring());
  }

  keepAlive(until: number): void {
    this.#modules.forEach((module) => module.keepAlive(until));
  }

  flushOfflineQueue(): void {
    this.#modules.forEach((module) => module.flushOfflineQueue());
  }

  setListener(listener: PositioningListener | null): void {
    this.#modules.forEach((module) => module.setListener(listener));
  }
}

// The modules this build has: none gives the null module, one is used as is.
export function positioningModuleOf(modules: readonly (PositioningModule | null)[]): PositioningModule {
  const present = modules.filter((module): module is PositioningModule => module !== null);
  const [only, ...others] = present;
  if (only === undefined) {
    return new NullPositioningModule();
  }
  return others.length === 0 ? only : new CombinedPositioningModule(present);
}
