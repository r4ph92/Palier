import type { ExitReceipt, WebSessionReceipt, WebSessionView } from '@palier/shared-types';
import { ACTIVE_ENTRY_SESSION_STATES } from '@palier/shared-types/entries';
import { receiptOf } from '../exits/exitParking.ts';
import { hashSessionToken } from '../sessions/sessionTokens.ts';
import { priceParkingSessionAt } from '../pricing/priceParkingSessionAt.ts';
import { MILLISECONDS_PER_DAY } from '../time/durations.ts';
import { WEB_SESSION_LIFETIME_DAYS } from './webEntryLimits.ts';
import type { WebSessionFinder, WebSessionRecord } from './WebSessionFinder.ts';

// 32 random bytes in base64url, as WebEntryAdmission issues them: anything else is never hashed or looked up.
const WEB_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const ACTIVE_STATES: readonly string[] = ACTIVE_ENTRY_SESSION_STATES;

export interface WebSessionLookup {
  readonly token: string | undefined;
  readonly now: Date;
}

// Q45: the cookie's token is the only proof. A spot number, a session id or an altered token finds nothing.
export async function findWebSession(finder: WebSessionFinder, { token, now }: WebSessionLookup): Promise<WebSessionRecord | null> {
  if (token === undefined || !WEB_TOKEN_PATTERN.test(token)) {
    return null;
  }
  const enteredSince = new Date(now.getTime() - WEB_SESSION_LIFETIME_DAYS * MILLISECONDS_PER_DAY);
  return finder.findByTokenHash(hashSessionToken(token), enteredSince);
}

export function isOpenWebSession(record: WebSessionRecord): boolean {
  return ACTIVE_STATES.includes(record.state);
}

// #59, #60: a link is worth a text or a Wallet pass only once the barrier opened and while the visitor is still inside.
export function isEnteredOpenWebSession(record: WebSessionRecord): boolean {
  return record.state !== 'CREATED' && isOpenWebSession(record);
}

// Priced by the API's clock, like the app's current session; a paid session shows the receipt the exit computed, a pending one that it follows.
export function webSessionViewOf(record: WebSessionRecord, now: Date): WebSessionView {
  if (isOpenWebSession(record)) {
    return openViewOf(record, now);
  }
  if (record.state === 'CLOSED_CAPTURE_PENDING') {
    return { kind: 'receipt-pending', lotName: record.lotName };
  }
  if (record.paidExit === null) {
    return { kind: 'ended', lotName: record.lotName };
  }
  return webReceiptViewOf(record, receiptOf(record, record.paidExit));
}

// The receipt as the exit computed it: the web exit shows it at once (#57), the session page each time it is read.
export function webReceiptViewOf(record: WebSessionRecord, receipt: ExitReceipt): WebSessionReceipt {
  return { kind: 'receipt', lotName: record.lotName, enteredAt: record.enteredAt.toISOString(), cardLast4: record.cardLast4, ...receipt };
}

function openViewOf(record: WebSessionRecord, now: Date): WebSessionView {
  const { elapsedMinutes, amountCents } = priceParkingSessionAt(record, now);
  return {
    kind: 'open',
    lotName: record.lotName,
    spot: record.spot,
    enteredAt: record.enteredAt.toISOString(),
    elapsedMinutes,
    amountCents,
    dailyCapCents: record.pricing.dailyCapCents,
  };
}
