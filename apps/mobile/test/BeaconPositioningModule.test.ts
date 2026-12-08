import { PLATFORM_BEACON_UUID } from '@palier/shared-types/beacons';
import { BeaconPositioningModule } from '../src/positioning/BeaconPositioningModule';
import type { BeaconPositioningPort, BeaconRanging } from '../src/positioning/beaconPositioningPort';
import type { RangedBeacon } from '../src/positioning/nearestAisle';
import type { PositioningListener } from '../src/positioning/PositioningModule';

const LOT_MAJOR = 1;

class FakeBeaconPort implements BeaconPositioningPort {
  readonly startRanging = jest.fn(async (uuid: string, major: number) => {
    void uuid;
    void major;
  });
  readonly stopRanging = jest.fn(async () => undefined);
  readonly removed = jest.fn();
  #listener: ((ranging: BeaconRanging) => void) | null = null;

  addListener(_event: 'onRanging', listener: (ranging: BeaconRanging) => void) {
    this.#listener = listener;
    return {
      remove: () => {
        this.#listener = null;
        this.removed();
      },
    };
  }

  // The nearest beacon gets accuracy 1 m, the others farther away.
  range(at: number, ...minors: number[]): void {
    this.#listener?.({ at, beacons: minors.map((minor, index) => beacon(minor, index + 1)) });
  }

  send(ranging: BeaconRanging): void {
    this.#listener?.(ranging);
  }
}

function beacon(minor: number, accuracy: number, major = LOT_MAJOR): RangedBeacon {
  return { major, minor, proximity: 'near', accuracy, rssi: -60 };
}

function spyListener(): jest.Mocked<PositioningListener> {
  return { onAisleChanged: jest.fn(), onLotExit: jest.fn(), onParkedDetected: jest.fn(), onQueueFlushed: jest.fn() };
}

function createRig() {
  const port = new FakeBeaconPort();
  const module = new BeaconPositioningModule(port);
  const listener = spyListener();
  module.setListener(listener);
  module.startMonitoring(PLATFORM_BEACON_UUID, LOT_MAJOR);
  return { port, module, listener };
}

describe('BeaconPositioningModule ranging the lot (story #19)', () => {
  it('starts ranging the lot of the session', () => {
    const { port } = createRig();

    expect(port.startRanging).toHaveBeenCalledWith(PLATFORM_BEACON_UUID, LOT_MAJOR);
  });

  it('reports an aisle once it was the nearest twice in a row, with the time of the second ranging', () => {
    const { port, listener } = createRig();

    port.range(1000, 1, 2);
    expect(listener.onAisleChanged).not.toHaveBeenCalled();
    port.range(2000, 1, 2);

    expect(listener.onAisleChanged).toHaveBeenCalledTimes(1);
    expect(listener.onAisleChanged).toHaveBeenCalledWith(1, 2000);
  });

  it('does not report the same aisle again within 15 seconds while the driver stays in it', () => {
    const { port, listener } = createRig();

    [1000, 2000, 3000, 16_999].forEach((at) => port.range(at, 1));

    expect(listener.onAisleChanged).toHaveBeenCalledTimes(1);
  });

  it('reports the exit lane again every 15 seconds while the driver waits at the barrier, so the exit report stays fresh', () => {
    const { port, listener } = createRig();

    [1000, 2000, 10_000, 17_000, 25_000, 32_000].forEach((at) => port.range(at, 0));

    expect(listener.onAisleChanged.mock.calls).toEqual([
      [0, 2000],
      [0, 17_000],
      [0, 32_000],
    ]);
  });

  it('ignores a single ranging where another beacon is nearer, then moves when the new aisle holds', () => {
    const { port, listener } = createRig();
    port.range(1000, 1);
    port.range(2000, 1);

    port.range(3000, 2, 1);
    port.range(4000, 1, 2);
    expect(listener.onAisleChanged).toHaveBeenCalledTimes(1);
    port.range(5000, 2, 1);
    port.range(6000, 2, 1);

    expect(listener.onAisleChanged).toHaveBeenLastCalledWith(2, 6000);
  });

  it('reports the exit lane, minor 0, like any aisle', () => {
    const { port, listener } = createRig();

    port.range(1000, 0);
    port.range(2000, 0);

    expect(listener.onAisleChanged).toHaveBeenCalledWith(0, 2000);
  });

  it('never moves the driver because of a beacon of another lot, however near', () => {
    const { port, listener } = createRig();

    [1000, 2000, 3000].forEach((at) => port.send({ at, beacons: [beacon(5, 0.2, 2), beacon(1, 4)] }));

    expect(listener.onAisleChanged).toHaveBeenCalledTimes(1);
    expect(listener.onAisleChanged).toHaveBeenCalledWith(1, 2000);
  });

  it('keeps the last aisle through rangings that hear no usable beacon', () => {
    const { port, listener } = createRig();
    port.range(1000, 1);
    port.range(2000, 1);

    port.send({ at: 3000, beacons: [] });
    port.send({ at: 4000, beacons: [{ ...beacon(2, -1), proximity: 'unknown' }] });
    port.range(5000, 1);

    expect(listener.onAisleChanged).toHaveBeenCalledTimes(1);
  });

  it('needs two rangings in a row: a ranging that hears nothing between two sightings breaks the streak', () => {
    const { port, listener } = createRig();
    port.range(1000, 1);
    port.range(2000, 1);

    port.range(3000, 2, 1);
    port.send({ at: 4000, beacons: [] });
    port.range(5000, 2, 1);
    expect(listener.onAisleChanged).toHaveBeenCalledTimes(1);
    port.range(6000, 2, 1);

    expect(listener.onAisleChanged).toHaveBeenLastCalledWith(2, 6000);
  });
});

describe('BeaconPositioningModule stopping (story #19)', () => {
  it('stops ranging and listening when the session ends', () => {
    const { port, module, listener } = createRig();

    module.stopMonitoring();
    port.range(1000, 1);
    port.range(2000, 1);

    expect(port.stopRanging).toHaveBeenCalledTimes(1);
    expect(port.removed).toHaveBeenCalledTimes(1);
    expect(listener.onAisleChanged).not.toHaveBeenCalled();
  });

  it('does nothing on a stop without a start', () => {
    const port = new FakeBeaconPort();

    new BeaconPositioningModule(port).stopMonitoring();

    expect(port.stopRanging).not.toHaveBeenCalled();
  });

  it('reports the aisle again in a new session, even the same one', () => {
    const { port, module, listener } = createRig();
    port.range(1000, 1);
    port.range(2000, 1);

    module.stopMonitoring();
    module.startMonitoring(PLATFORM_BEACON_UUID, LOT_MAJOR);
    port.range(3000, 1);
    port.range(4000, 1);

    expect(listener.onAisleChanged).toHaveBeenCalledTimes(2);
    expect(port.startRanging).toHaveBeenCalledTimes(2);
  });

  it('swallows a ranging that cannot start, and still stops and starts again afterwards', async () => {
    const port = new FakeBeaconPort();
    port.startRanging.mockRejectedValueOnce(new Error('Invalid beacon UUID'));
    const module = new BeaconPositioningModule(port);
    const listener = spyListener();
    module.setListener(listener);

    module.startMonitoring('not-a-uuid', LOT_MAJOR);
    await new Promise(process.nextTick);
    module.stopMonitoring();
    module.startMonitoring(PLATFORM_BEACON_UUID, LOT_MAJOR);
    port.range(1000, 1);
    port.range(2000, 1);

    expect(port.stopRanging).toHaveBeenCalledTimes(1);
    expect(listener.onAisleChanged).toHaveBeenCalledWith(1, 2000);
  });
});
