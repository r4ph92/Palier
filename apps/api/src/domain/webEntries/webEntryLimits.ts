// Counted per address, since the visitor has no account. Opening the page reads only, so it is allowed more often.
export const WEB_QUOTE_LIMIT = 30;
// Each payment creates a Stripe customer and an intent: this bounds what one address can make Stripe create.
export const WEB_PAYMENT_LIMIT = 5;
export const WEB_ENTRY_LIMIT = 5;
// #57: a repeated scan of the exit QR only rereads the receipt, so the exit allows as many tries as opening the page.
export const WEB_EXIT_LIMIT = 30;
export const WEB_ENTRY_WINDOW_MILLISECONDS = 10 * 60 * 1000;
// Q45: the visitor's cookie, and the server's lookup behind it, last 30 days from the entry.
export const WEB_SESSION_LIFETIME_DAYS = 30;
