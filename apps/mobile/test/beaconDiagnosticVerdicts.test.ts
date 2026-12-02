import { nearestAisle, type RangedBeacon } from '../src/dev/beaconDiagnostic/nearestAisle';
import { survivalVerdict } from '../src/dev/beaconDiagnostic/survivalVerdict';
import { walkResult, walksVerdict, type AisleReading, type Walk } from '../src/dev/beaconDiagnostic/walkVerdict';

function beacon(overrides: Partial<RangedBeacon>): RangedBeacon {
  return { major: 1, minor: 1, proximity: 'near', accuracy: 2, rssi: -70, ...overrides };
}

describe('nearestAisle', () => {
  it('returns the minor of the closest beacon of the lot', () => {
    const beacons = [beacon({ minor: 1, accuracy: 4.2 }), beacon({ minor: 2, accuracy: 1.1 }), beacon({ minor: 0, accuracy: 7 })];

    expect(nearestAisle(beacons, 1)).toBe(2);
  });

  it('ignores a closer beacon of another lot', () => {
    const beacons = [beacon({ major: 2, minor: 9, accuracy: 0.3 }), beacon({ minor: 1, accuracy: 3 })];

    expect(nearestAisle(beacons, 1)).toBe(1);
  });

  it('ignores beacons whose distance is unknown', () => {
    const beacons = [beacon({ minor: 2, proximity: 'unknown', accuracy: -1 }), beacon({ minor: 1, accuracy: 6 })];

    expect(nearestAisle(beacons, 1)).toBe(1);
  });

  it('ignores a negative accuracy even when the proximity is known', () => {
    expect(nearestAisle([beacon({ minor: 2, accuracy: -1 })], 1)).toBeNull();
  });

  it('returns null when nothing is ranged', () => {
    expect(nearestAisle([], 1)).toBeNull();
  });

  it('reads the exit lane as minor 0, not as no aisle', () => {
    expect(nearestAisle([beacon({ minor: 0, accuracy: 1 })], 1)).toBe(0);
  });
});

describe('survivalVerdict', () => {
  const START = 1_000_000;
  const everySecondsFor = (step: number, durationMs: number) =>
    Array.from({ length: Math.floor(durationMs / (step * 1000)) }, (_, index) => START + (index + 1) * step * 1000);

  it('passes 3 minutes of callbacks every second', () => {
    const verdict = survivalVerdict(everySecondsFor(1, 180_000), START, START + 180_000);

    expect(verdict).toEqual({ callbackCount: 180, durationMs: 180_000, longestGapMs: 1000, passed: true });
  });

  it('passes a gap of exactly 10 seconds', () => {
    expect(survivalVerdict(everySecondsFor(10, 180_000), START, START + 180_000).passed).toBe(true);
  });

  it('fails a single gap longer than 10 seconds', () => {
    const times = everySecondsFor(1, 180_000).filter((time) => time <= START + 60_000 || time > START + 70_000);

    const verdict = survivalVerdict(times, START, START + 180_000);

    expect(verdict.longestGapMs).toBe(11_000);
    expect(verdict.passed).toBe(false);
  });

  it('fails a session shorter than 3 minutes, even with regular callbacks', () => {
    expect(survivalVerdict(everySecondsFor(1, 179_000), START, START + 179_000).passed).toBe(false);
  });

  it('counts the silence before the first callback', () => {
    const times = everySecondsFor(1, 180_000).filter((time) => time > START + 15_000);

    expect(survivalVerdict(times, START, START + 180_000).longestGapMs).toBe(16_000);
  });

  it('counts the silence after the last callback, when ranging stops halfway', () => {
    const times = everySecondsFor(1, 90_000);

    const verdict = survivalVerdict(times, START, START + 180_000);

    expect(verdict.longestGapMs).toBe(90_000);
    expect(verdict.passed).toBe(false);
  });

  it('fails an empty session as one long gap', () => {
    expect(survivalVerdict([], START, START + 180_000)).toEqual({ callbackCount: 0, durationMs: 180_000, longestGapMs: 180_000, passed: false });
  });

  it('leaves out callbacks outside the session', () => {
    const verdict = survivalVerdict([START - 500, ...everySecondsFor(1, 180_000), START + 181_000], START, START + 180_000);

    expect(verdict.callbackCount).toBe(180);
  });
});

const AISLES = { fromMinor: 1, toMinor: 2 };

describe('walkResult', () => {
  const MIDLINE = 50_000;
  const WALK: Walk = { midlineAt: MIDLINE, endedAt: MIDLINE + 20_000 };
  const readingsEverySecond = (minorAt: (at: number) => number | null): AisleReading[] =>
    Array.from({ length: 80 }, (_, index) => {
      const at = 1000 + index * 1000;
      return { at, minor: minorAt(at) };
    });

  it('passes a switch from aisle 1 to aisle 2 three seconds after the midline', () => {
    const readings = readingsEverySecond((at) => (at < MIDLINE + 3000 ? 1 : 2));

    expect(walkResult(readings, WALK, AISLES)).toEqual({ fromMinor: 1, toMinor: 2, switchDelayMs: 3000, switchedBack: false, passed: true });
  });

  it('passes a switch exactly 5 seconds after the midline', () => {
    const readings = readingsEverySecond((at) => (at < MIDLINE + 5000 ? 1 : 2));

    expect(walkResult(readings, WALK, AISLES).passed).toBe(true);
  });

  it('fails a switch 6 seconds after the midline', () => {
    const readings = readingsEverySecond((at) => (at < MIDLINE + 6000 ? 1 : 2));

    expect(walkResult(readings, WALK, AISLES)).toMatchObject({ switchDelayMs: 6000, passed: false });
  });

  it('fails a walk that switches back to aisle 1 while standing in aisle 2', () => {
    const readings = readingsEverySecond((at) => (at < MIDLINE + 2000 || at === MIDLINE + 12_000 ? 1 : 2));

    expect(walkResult(readings, WALK, AISLES)).toMatchObject({ switchDelayMs: 2000, switchedBack: true, passed: false });
  });

  it('ignores the walk back to aisle 1 after "Fin du passage"', () => {
    const readings = readingsEverySecond((at) => (at < MIDLINE + 2000 || at > WALK.endedAt ? 1 : 2));

    expect(walkResult(readings, WALK, AISLES).passed).toBe(true);
  });

  it('does not read a callback with no usable beacon as a switch back', () => {
    const readings = readingsEverySecond((at) => {
      if (at < MIDLINE + 2000) {
        return 1;
      }
      return at === MIDLINE + 8000 ? null : 2;
    });

    expect(walkResult(readings, WALK, AISLES).passed).toBe(true);
  });

  it('does not count the exit lane as the switch to aisle 2', () => {
    const readings = readingsEverySecond((at) => {
      if (at < MIDLINE + 2000) {
        return 1;
      }
      return at < MIDLINE + 7000 ? 0 : 2;
    });

    expect(walkResult(readings, WALK, AISLES)).toMatchObject({ switchDelayMs: 7000, passed: false });
  });

  it('counts the exit lane seen while standing in aisle 2 as switching back', () => {
    const readings = readingsEverySecond((at) => {
      if (at < MIDLINE + 2000) {
        return 1;
      }
      return at === MIDLINE + 10_000 ? 0 : 2;
    });

    expect(walkResult(readings, WALK, AISLES)).toMatchObject({ switchedBack: true, passed: false });
  });

  it('fails a walk that already starts in aisle 2', () => {
    const readings = readingsEverySecond(() => 2);

    expect(walkResult(readings, WALK, AISLES)).toMatchObject({ fromMinor: 2, switchDelayMs: null, passed: false });
  });

  it('fails a walk that starts from the exit lane instead of aisle 1', () => {
    const readings = readingsEverySecond((at) => (at < MIDLINE + 2000 ? 0 : 2));

    expect(walkResult(readings, WALK, AISLES)).toMatchObject({ fromMinor: 0, switchDelayMs: null, passed: false });
  });

  it('fails a walk where the aisle never changes', () => {
    const readings = readingsEverySecond(() => 1);

    expect(walkResult(readings, WALK, AISLES)).toEqual({ fromMinor: 1, toMinor: null, switchDelayMs: null, switchedBack: false, passed: false });
  });

  it('fails a walk with no aisle known before the midline', () => {
    const readings = readingsEverySecond((at) => (at < MIDLINE ? null : 2));

    expect(walkResult(readings, WALK, AISLES)).toMatchObject({ fromMinor: null, passed: false });
  });
});

describe('walksVerdict', () => {
  const walkAt = (index: number): Walk => ({ midlineAt: index * 60_000 + 30_000, endedAt: index * 60_000 + 50_000 });
  // Aisle 1 until `delay` after each midline, aisle 2 until the walk ends, then back to aisle 1.
  const readingsFor = (delays: readonly number[]): AisleReading[] =>
    Array.from({ length: delays.length * 60 }, (_, second) => {
      const at = second * 1000;
      const walkIndex = Math.floor(at / 60_000);
      const walk = walkAt(walkIndex);
      const inAisle2 = at >= walk.midlineAt + (delays[walkIndex] ?? 0) && at <= walk.endedAt;
      return { at, minor: inAisle2 ? 2 : 1 };
    });
  const walks = (count: number) => Array.from({ length: count }, (_, index) => walkAt(index));

  it('passes 9 good walks out of 10', () => {
    const delays = [2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 7000];

    const verdict = walksVerdict(readingsFor(delays), walks(10), AISLES);

    expect(verdict.passedCount).toBe(9);
    expect(verdict.passed).toBe(true);
  });

  it('fails 8 good walks out of 10', () => {
    const delays = [2000, 2000, 2000, 2000, 2000, 2000, 2000, 2000, 7000, 7000];

    expect(walksVerdict(readingsFor(delays), walks(10), AISLES).passed).toBe(false);
  });

  it('fails fewer than 10 walks, even if all pass', () => {
    const delays = Array.from({ length: 9 }, () => 1000);

    expect(walksVerdict(readingsFor(delays), walks(9), AISLES)).toMatchObject({ passedCount: 9, passed: false });
  });
});
