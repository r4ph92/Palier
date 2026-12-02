// #14, first criterion: ranging callbacks at least every 10 seconds over 3 minutes with the screen locked.
export const SURVIVAL_MAX_GAP_MS = 10_000;
export const SURVIVAL_MIN_DURATION_MS = 180_000;

export interface SurvivalVerdict {
  readonly callbackCount: number;
  readonly durationMs: number;
  readonly longestGapMs: number;
  readonly passed: boolean;
}

// The gaps include the start of the session to the first callback and the last callback to its end,
// so a session where ranging stops halfway fails even if the callbacks before were regular.
export function survivalVerdict(callbackTimes: readonly number[], startedAt: number, endedAt: number): SurvivalVerdict {
  const moments = [startedAt, ...callbackTimes.filter((time) => time >= startedAt && time <= endedAt), endedAt].sort((a, b) => a - b);
  let longestGapMs = 0;
  for (let index = 1; index < moments.length; index += 1) {
    longestGapMs = Math.max(longestGapMs, moments[index] - moments[index - 1]);
  }
  const durationMs = endedAt - startedAt;
  return {
    callbackCount: moments.length - 2,
    durationMs,
    longestGapMs,
    passed: durationMs >= SURVIVAL_MIN_DURATION_MS && longestGapMs <= SURVIVAL_MAX_GAP_MS,
  };
}
