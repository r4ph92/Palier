// #14, second criterion: the nearest aisle switches within 5 seconds of crossing the midline, in at least 9 walks out of 10,
// and never switches back while the tester stands in the new aisle.
export const WALK_MAX_SWITCH_DELAY_MS = 5_000;
export const WALKS_REQUIRED = 10;
export const WALK_PASS_RATIO = 0.9;

// The nearest aisle after one ranging callback; null when no beacon of the lot had a usable distance.
export interface AisleReading {
  readonly at: number;
  readonly minor: number | null;
}

// The tester taps "Ligne du milieu" when crossing, then "Fin du passage" before walking back.
export interface Walk {
  readonly midlineAt: number;
  readonly endedAt: number;
}

export interface WalkResult {
  readonly fromMinor: number | null;
  readonly toMinor: number | null;
  readonly switchDelayMs: number | null;
  readonly switchedBack: boolean;
  readonly passed: boolean;
}

export interface WalksVerdict {
  readonly walks: readonly WalkResult[];
  readonly passedCount: number;
  readonly passed: boolean;
}

// The aisles a walk goes between, as #14 words it: aisle 1 to aisle 2.
export interface WalkAisles {
  readonly fromMinor: number;
  readonly toMinor: number;
}

// A walk must start from the first aisle and reach the second: a nearer exit-lane beacon on either side does not count.
// Once there, any other aisle seen before "Fin du passage" counts as switching back.
export function walkResult(readings: readonly AisleReading[], walk: Walk, aisles: WalkAisles): WalkResult {
  const targetMinor = aisles.toMinor;
  const fromMinor = lastMinorBefore(readings, walk.midlineAt);
  const during = readings.filter((reading) => reading.at >= walk.midlineAt && reading.at <= walk.endedAt);
  const switchIndex = fromMinor === aisles.fromMinor ? during.findIndex((reading) => reading.minor === targetMinor) : -1;
  const switchReading = during[switchIndex];
  if (switchReading === undefined) {
    return { fromMinor, toMinor: null, switchDelayMs: null, switchedBack: false, passed: false };
  }
  const switchDelayMs = switchReading.at - walk.midlineAt;
  const switchedBack = during.slice(switchIndex + 1).some((reading) => reading.minor !== null && reading.minor !== targetMinor);
  return {
    fromMinor,
    toMinor: targetMinor,
    switchDelayMs,
    switchedBack,
    passed: switchDelayMs <= WALK_MAX_SWITCH_DELAY_MS && !switchedBack,
  };
}

export function walksVerdict(readings: readonly AisleReading[], walks: readonly Walk[], aisles: WalkAisles): WalksVerdict {
  const results = walks.map((walk) => walkResult(readings, walk, aisles));
  const passedCount = results.filter((result) => result.passed).length;
  return {
    walks: results,
    passedCount,
    passed: results.length >= WALKS_REQUIRED && passedCount >= Math.ceil(results.length * WALK_PASS_RATIO),
  };
}

function lastMinorBefore(readings: readonly AisleReading[], moment: number): number | null {
  let minor: number | null = null;
  for (const reading of readings) {
    if (reading.at < moment && reading.minor !== null) {
      minor = reading.minor;
    }
  }
  return minor;
}
