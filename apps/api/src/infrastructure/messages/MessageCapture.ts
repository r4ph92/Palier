import type { Clock } from '../../domain/time/Clock.ts';
import type { Email, EmailSender } from '../../domain/messages/EmailSender.ts';
import type { TextMessage, TextMessageSender } from '../../domain/messages/TextMessageSender.ts';

// #59 sends texts; #58 adds emails to the same capture.
export type MessageChannel = 'text' | 'email';

export interface MessageToCapture {
  readonly channel: MessageChannel;
  readonly to: string;
  // Emails only.
  readonly subject?: string;
  readonly body: string;
}

export interface CapturedMessage extends MessageToCapture {
  readonly sentAt: string;
}

// Enough to follow a demo; older messages fall off, so the process never grows with them.
export const CAPTURED_MESSAGE_LIMIT = 50;

// MESSAGE_DELIVERY=captured: stands in for the providers, in this process's memory only, never in the database or the log.
export class MessageCapture {
  readonly #messages: CapturedMessage[] = [];
  readonly #clock: Clock;

  constructor(clock: Clock) {
    this.#clock = clock;
  }

  capture(message: MessageToCapture): void {
    this.#messages.unshift({ ...message, sentAt: this.#clock().toISOString() });
    this.#messages.length = Math.min(this.#messages.length, CAPTURED_MESSAGE_LIMIT);
  }

  // Newest first.
  recent(): readonly CapturedMessage[] {
    return [...this.#messages];
  }
}

export class CapturedTextMessageSender implements TextMessageSender {
  readonly #capture: MessageCapture;

  constructor(capture: MessageCapture) {
    this.#capture = capture;
  }

  send({ to, body }: TextMessage): Promise<void> {
    this.#capture.capture({ channel: 'text', to, body });
    return Promise.resolve();
  }
}

export class CapturedEmailSender implements EmailSender {
  readonly #capture: MessageCapture;

  constructor(capture: MessageCapture) {
    this.#capture = capture;
  }

  send({ to, subject, body }: Email): Promise<void> {
    this.#capture.capture({ channel: 'email', to, subject, body });
    return Promise.resolve();
  }
}
