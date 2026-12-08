import { PLATFORM_BEACON_UUID } from '@palier/shared-types/beacons';
import { CombinedPositioningModule, positioningModuleOf } from '../src/positioning/CombinedPositioningModule';
import { NullPositioningModule } from '../src/positioning/NullPositioningModule';
import { PositioningCore } from '../src/positioning/PositioningCore';
import type { PositioningListener, PositioningModule } from '../src/positioning/PositioningModule';

class SpyModule implements PositioningModule {
  readonly startMonitoring = jest.fn();
  readonly stopMonitoring = jest.fn();
  readonly keepAlive = jest.fn();
  readonly flushOfflineQueue = jest.fn();
  listener: PositioningListener | null = null;

  setListener(listener: PositioningListener | null): void {
    this.listener = listener;
  }
}

describe('CombinedPositioningModule (story #19)', () => {
  it('sends every command to each module', () => {
    const beacons = new SpyModule();
    const simulated = new SpyModule();
    const core = new PositioningCore(new CombinedPositioningModule([beacons, simulated]));

    core.startMonitoring(PLATFORM_BEACON_UUID, 1);
    core.keepAlive(5000);
    core.flushOfflineQueue();
    core.stopMonitoring();

    for (const module of [beacons, simulated]) {
      expect(module.startMonitoring).toHaveBeenCalledWith(PLATFORM_BEACON_UUID, 1);
      expect(module.keepAlive).toHaveBeenCalledWith(5000);
      expect(module.flushOfflineQueue).toHaveBeenCalledTimes(1);
      expect(module.stopMonitoring).toHaveBeenCalledTimes(1);
    }
  });

  it('lets the real beacons and the simulated signals both reach the app', () => {
    const beacons = new SpyModule();
    const simulated = new SpyModule();
    const core = new PositioningCore(new CombinedPositioningModule([beacons, simulated]));
    const onAisleChanged = jest.fn();
    core.subscribe({ onAisleChanged, onLotExit: jest.fn(), onParkedDetected: jest.fn(), onQueueFlushed: jest.fn() });

    beacons.listener?.onAisleChanged(1, 1000);
    simulated.listener?.onAisleChanged(2, 2000);

    expect(onAisleChanged.mock.calls).toEqual([
      [1, 1000],
      [2, 2000],
    ]);
  });
});

describe('positioningModuleOf (story #19)', () => {
  it('uses the null module when the build has neither the native module nor the developer tools', () => {
    expect(positioningModuleOf([null, null])).toBeInstanceOf(NullPositioningModule);
  });

  it('uses the only module the build has as is', () => {
    const beacons = new SpyModule();

    expect(positioningModuleOf([beacons, null])).toBe(beacons);
  });

  it('combines the native module and the simulated one', () => {
    expect(positioningModuleOf([new SpyModule(), new SpyModule()])).toBeInstanceOf(CombinedPositioningModule);
  });
});
