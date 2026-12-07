import { createHash } from 'node:crypto';
import { MILLISECONDS_PER_DAY } from '../time/durations.ts';
import { WEB_SESSION_LIFETIME_DAYS } from '../webEntries/webEntryLimits.ts';
import { sessionLinkUrl, type SessionLink, type SessionLinkLanguage } from '../webEntries/sessionLinkText.ts';
import type { WebSessionRecord } from '../webEntries/WebSessionFinder.ts';
import type { WalletPass } from './WalletPass.ts';
import { WALLET_PASS_DESCRIPTIONS, WALLET_PASS_LABELS } from './walletPassText.ts';

const SERIAL_NUMBER_PREFIX = 'wallet-pass:';

export function walletPassOf(record: WebSessionRecord, link: SessionLink, language: SessionLinkLanguage): WalletPass {
  return {
    serialNumber: walletPassSerialNumber(link.token),
    description: WALLET_PASS_DESCRIPTIONS[language](record.lotName, record.spot.number),
    lotName: record.lotName,
    spotNumber: record.spot.number,
    enteredAt: record.enteredAt,
    sessionLink: sessionLinkUrl(link),
    // The link dies with the session's 30 days (Q45), so Wallet greys the pass out then.
    expiresAt: new Date(record.enteredAt.getTime() + WEB_SESSION_LIFETIME_DAYS * MILLISECONDS_PER_DAY),
    labels: WALLET_PASS_LABELS[language],
  };
}

export function walletPassSerialNumber(token: string): string {
  return createHash('sha256').update(`${SERIAL_NUMBER_PREFIX}${token}`).digest('hex');
}
