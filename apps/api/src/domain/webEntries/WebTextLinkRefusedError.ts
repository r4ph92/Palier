import type { WebTextLinkRefusalCode } from '@palier/shared-types';

const MESSAGES: Record<WebTextLinkRefusalCode, string> = {
  INVALID_PHONE: 'Invalid number. Enter a 10-digit number.',
  TOO_MANY_TEXTS: 'Too many texts sent. Try again later.',
  SESSION_NOT_TEXTABLE: 'This session is not open.',
  TEXTS_UNAVAILABLE: 'Texts are unavailable.',
};

export class WebTextLinkRefusedError extends Error {
  readonly reason: WebTextLinkRefusalCode;

  constructor(reason: WebTextLinkRefusalCode) {
    super(MESSAGES[reason]);
    this.name = 'WebTextLinkRefusedError';
    this.reason = reason;
  }
}
