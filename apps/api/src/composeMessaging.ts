import type { MessageDelivery } from './config/messageDelivery.ts';
import type { Clock } from './domain/time/Clock.ts';
import type { WebSessionMessaging } from './domain/webEntries/WebSessionMessaging.ts';
import { CapturedEmailSender, CapturedTextMessageSender, MessageCapture } from './infrastructure/messages/MessageCapture.ts';

export interface MessagingComposition {
  readonly delivery: MessageDelivery;
  readonly webOrigin: string | null;
  readonly clock: Clock;
}

export interface ComposedMessaging {
  // Served at /demo/messages when present.
  readonly capture: MessageCapture | undefined;
  readonly webSessions: WebSessionMessaging | null;
}

// No provider adapter yet (decision 060): until the accounts exist, captured is the only way a text or an email leaves.
export function composeMessaging({ delivery, webOrigin, clock }: MessagingComposition): ComposedMessaging {
  if (delivery === 'none') {
    return { capture: undefined, webSessions: null };
  }
  if (webOrigin === null) {
    throw new Error(`WEB_ORIGIN is required with MESSAGE_DELIVERY=${delivery}: every session link starts with it.`);
  }
  const capture = new MessageCapture(clock);
  return { capture, webSessions: { texts: new CapturedTextMessageSender(capture), emails: new CapturedEmailSender(capture), webOrigin } };
}
