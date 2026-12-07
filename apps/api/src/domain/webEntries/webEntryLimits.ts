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
// #59: each text costs money and reaches a stranger's phone, so a session gets 3 a day and an address 5 per 10 minutes.
export const WEB_TEXTS_PER_SESSION = 3;
export const WEB_TEXT_SESSION_WINDOW_MILLISECONDS = 24 * 60 * 60 * 1000;
export const WEB_TEXTS_PER_ADDRESS = 5;
export const WEB_TEXT_ADDRESS_WINDOW_MILLISECONDS = 10 * 60 * 1000;
// #60: each pass costs a signature, so a session gets 10 an hour, counted by the token's hash.
export const WEB_WALLET_PASSES_PER_SESSION = 10;
export const WEB_WALLET_PASS_WINDOW_MILLISECONDS = 60 * 60 * 1000;
