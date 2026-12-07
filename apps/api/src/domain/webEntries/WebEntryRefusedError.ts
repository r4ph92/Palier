import type { WebEntryRefusalCode } from '@palier/shared-types';

const MESSAGES: Record<WebEntryRefusalCode, string> = {
  QR_NOT_RECOGNIZED: 'This QR is not a Palier terminal.',
  NOT_AN_ENTRY_GATE: 'This QR is not an entry terminal.',
  LOT_NOT_IN_SERVICE: 'This lot is not in service.',
  GATE_UNAVAILABLE: 'This gate cannot be opened by Palier right now.',
  GATE_SILENT: 'This terminal stopped answering; entry is not possible.',
  OPERATOR_NOT_PAYABLE: 'This lot cannot take payments right now.',
  LOT_FULL: 'This lot is full.',
  PAYMENT_NOT_AUTHORIZED: 'No authorized payment matches this entry.',
  PAYMENTS_UNAVAILABLE: 'Card payments are unavailable right now.',
  TOO_MANY_ENTRIES: 'Too many entry attempts. Try again in a few minutes.',
};

const WEB_CODES: readonly string[] = Object.keys(MESSAGES);

export function isWebEntryRefusalCode(code: string): code is WebEntryRefusalCode {
  return WEB_CODES.includes(code);
}

export interface WebEntryRefusalOptions extends ErrorOptions {
  // LOT_FULL after the payment only: whether Stripe confirmed the authorization was cancelled.
  readonly holdReleased?: boolean;
}

export class WebEntryRefusedError extends Error {
  readonly reason: WebEntryRefusalCode;
  readonly holdReleased: boolean | undefined;

  constructor(reason: WebEntryRefusalCode, options?: WebEntryRefusalOptions) {
    super(MESSAGES[reason], options);
    this.name = 'WebEntryRefusedError';
    this.reason = reason;
    this.holdReleased = options?.holdReleased;
  }
}
