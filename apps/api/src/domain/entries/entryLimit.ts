import { MILLISECONDS_PER_MINUTE } from '../time/durations.ts';

// Same window as card setups: it bounds the card holds one driver token can ask Stripe for.
export const ENTRY_LIMIT = 5;
export const ENTRY_WINDOW_MINUTES = 10;
export const ENTRY_WINDOW_MILLISECONDS = ENTRY_WINDOW_MINUTES * MILLISECONDS_PER_MINUTE;
