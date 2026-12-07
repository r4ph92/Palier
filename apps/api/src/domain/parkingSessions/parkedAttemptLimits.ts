import { MILLISECONDS_PER_MINUTE } from '../time/durations.ts';

// Counted before the lot lock is taken, so a script cannot keep the lock busy or read every spot's state.
export const PARKED_ANSWER_LIMIT = 10;
// Higher than the answers: the app may resend a walk signal (repeated signal, offline replay).
export const PARKED_SIGNAL_LIMIT = 20;
// An honest driver sends at most 3 accepted reports a session (#129) plus a few resends; refused reports count too, because each takes the lot lock.
export const SPOT_REPORT_ATTEMPT_LIMIT = 10;
export const PARKED_ATTEMPT_WINDOW_MINUTES = 10;
export const PARKED_ATTEMPT_WINDOW_MILLISECONDS = PARKED_ATTEMPT_WINDOW_MINUTES * MILLISECONDS_PER_MINUTE;
