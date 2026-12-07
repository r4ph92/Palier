import type { WebExitRefusalCode, WebSessionView } from '@palier/shared-types';
import type { EntryGate, EntryGateRepository } from '../entries/EntryGateRepository.ts';
import { recognizedGate } from '../entries/entryGateChecks.ts';
import { leaveSession, type ExitOutcome, type ExitRefusal, type ExitSettlement } from '../exits/exitParking.ts';
import type { Clock } from '../time/Clock.ts';
import { findWebSession, webReceiptViewOf } from '../webEntries/findWebSession.ts';
import { receiptEmailOf, type ReceiptEmail } from '../webEntries/VisitorEmails.ts';
import type { WebSessionFinder, WebSessionRecord } from '../webEntries/WebSessionFinder.ts';
import { WebExitRefusedError } from './WebExitRefusedError.ts';

export interface WebExitDependencies extends ExitSettlement {
  readonly gates: EntryGateRepository;
  readonly sessions: WebSessionFinder;
}

export interface WebExitScan {
  readonly qrContent: string;
  // The visitor's cookie: the only proof of which session leaves (Q45).
  readonly token: string | undefined;
  readonly clock: Clock;
}

export interface WebExit {
  readonly view: WebSessionView;
  // #58: the receipt to email when this scan took the payment; null on a repeated scan or a pending capture.
  readonly paidNow: ReceiptEmail | null;
}

const REFUSAL_CODES: Record<ExitRefusal, WebExitRefusalCode> = {
  'not-found': 'SESSION_NOT_FOUND',
  'entry-not-confirmed': 'ENTRY_NOT_CONFIRMED',
  closed: 'SESSION_CLOSED',
  'gate-unavailable': 'GATE_UNAVAILABLE',
  'payments-unavailable': 'PAYMENTS_UNAVAILABLE',
  'lot-busy': 'LOT_BUSY',
};

// #57: the app's exit (capture, close, open) for the session this browser's cookie names, at the exit gate whose QR was scanned.
// The QR is checked before the cookie, and the lot before any money moves: a wrong QR or a missing cookie captures and opens nothing.
export async function leaveByExitQr(dependencies: WebExitDependencies, { qrContent, token, clock }: WebExitScan): Promise<WebExit> {
  const gate = await recognizedExitGate(dependencies.gates, qrContent);
  const record = await findWebSession(dependencies.sessions, { token, now: clock() });
  if (record === null) {
    throw new WebExitRefusedError('SESSION_NOT_FOUND');
  }
  if (record.lotId !== gate.lot.id) {
    throw new WebExitRefusedError('QR_NOT_THIS_LOT');
  }
  // The visitor is at the gate they scanned: it opens, whichever exit gate the lot lists first.
  const left = await leaveSession(dependencies, { ...record, exitGateId: gate.id }, { clock, identification: 'APP', exitGateId: gate.id });
  const view = viewAfter(record, left);
  return { view, paidNow: left.outcome === 'left' ? receiptEmailOf(record, view) : null };
}

async function recognizedExitGate(gates: EntryGateRepository, qrContent: string): Promise<EntryGate> {
  const gate = await recognizedGate(gates, qrContent);
  if (gate.kind !== 'EXIT') {
    throw new WebExitRefusedError('NOT_AN_EXIT_GATE');
  }
  return gate;
}

function viewAfter(record: WebSessionRecord, left: ExitOutcome): WebSessionView {
  if (left.outcome === 'left' || left.outcome === 'already') {
    return webReceiptViewOf(record, left.receipt);
  }
  if (left.outcome === 'capture-pending') {
    return { kind: 'receipt-pending', lotName: record.lotName };
  }
  throw new WebExitRefusedError(REFUSAL_CODES[left.outcome]);
}
