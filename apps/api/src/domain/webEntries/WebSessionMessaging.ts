import type { TextMessageSender } from '../messages/TextMessageSender.ts';

// Null in the route dependencies with MESSAGE_DELIVERY=none: the page then offers no text.
export interface WebSessionMessaging {
  readonly texts: TextMessageSender;
  // WEB_ORIGIN, never the request's Host header: a forged Host must not put another site in the link (decision 060).
  readonly webOrigin: string;
}
