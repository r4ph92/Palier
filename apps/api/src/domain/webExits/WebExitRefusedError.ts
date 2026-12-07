import type { WebExitRefusalCode } from '@palier/shared-types';

const MESSAGES: Record<WebExitRefusalCode, string> = {
  QR_NOT_RECOGNIZED: 'This QR is not a Palier terminal.',
  NOT_AN_EXIT_GATE: 'This QR is not an exit terminal.',
  SESSION_NOT_FOUND: 'No session for this browser.',
  QR_NOT_THIS_LOT: "This exit is not in the session's lot.",
  ENTRY_NOT_CONFIRMED: 'The entry of this session is not confirmed.',
  SESSION_CLOSED: 'This session is closed.',
  GATE_UNAVAILABLE: 'This gate cannot be opened by Palier right now.',
  PAYMENTS_UNAVAILABLE: 'Card payments are unavailable right now.',
  LOT_BUSY: 'The lot is busy. Try again in a moment.',
  TOO_MANY_EXITS: 'Too many exit attempts. Try again in a few minutes.',
};

export class WebExitRefusedError extends Error {
  readonly reason: WebExitRefusalCode;

  constructor(reason: WebExitRefusalCode, options?: ErrorOptions) {
    super(MESSAGES[reason], options);
    this.name = 'WebExitRefusedError';
    this.reason = reason;
  }
}
