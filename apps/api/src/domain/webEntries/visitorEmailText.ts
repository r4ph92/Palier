import type { AssignedSpot, WebSessionReceipt } from '@palier/shared-types';
import type { SessionLinkLanguage } from './sessionLinkText.ts';

// Palier's lots are in Québec; the server's own zone must not decide the times a visitor reads.
const LOT_TIME_ZONE = 'America/Toronto';
const MINUTES_PER_HOUR = 60;
const CENTS_PER_DOLLAR = 100;
const LOCALES: Readonly<Record<SessionLinkLanguage, string>> = { fr: 'fr-CA', en: 'en-CA' };
const LABEL_SEPARATORS: Readonly<Record<SessionLinkLanguage, string>> = { fr: ' : ', en: ': ' };

export interface EmailText {
  readonly subject: string;
  readonly body: string;
}

export interface EntryLinkText {
  readonly spot: AssignedSpot;
  readonly lotName: string;
  readonly url: string;
}

interface ReceiptLabels {
  readonly subject: (lotName: string) => string;
  readonly entered: string;
  readonly exited: string;
  readonly duration: string;
  readonly paid: string;
  readonly card: (last4: string) => string;
  readonly unpaid: string;
}

const ENTRY_SUBJECTS: Readonly<Record<SessionLinkLanguage, (spot: string, lotName: string) => string>> = {
  fr: (spot, lotName) => `Votre place ${spot} à ${lotName}`,
  en: (spot, lotName) => `Your spot ${spot} at ${lotName}`,
};

const ENTRY_BODIES: Readonly<Record<SessionLinkLanguage, (url: string) => string>> = {
  fr: (url) => `Ouvrez ce lien pour retrouver votre session, même dans un autre navigateur :\n${url}\n\nNe le partagez pas : il suffit pour sortir avec votre session.\n\nPalier`,
  en: (url) => `Open this link to find your session, even in another browser:\n${url}\n\nDo not share it: it is enough to leave with your session.\n\nPalier`,
};

const RECEIPT_LABELS: Readonly<Record<SessionLinkLanguage, ReceiptLabels>> = {
  fr: {
    subject: (lotName) => `Reçu Palier : ${lotName}`,
    entered: 'Entrée',
    exited: 'Sortie',
    duration: 'Durée',
    paid: 'Payé',
    card: (last4) => `carte se terminant par ${last4}`,
    unpaid: 'Reste dû',
  },
  en: {
    subject: (lotName) => `Palier receipt: ${lotName}`,
    entered: 'Entered',
    exited: 'Left',
    duration: 'Duration',
    paid: 'Paid',
    card: (last4) => `card ending in ${last4}`,
    unpaid: 'Still owed',
  },
};

// #58: plain text, no promotion (CASL); the link is the visitor's proof, so only this email carries it.
export function entryLinkEmailText({ spot, lotName, url }: EntryLinkText, language: SessionLinkLanguage): EmailText {
  return { subject: ENTRY_SUBJECTS[language](spot.number, lotName), body: ENTRY_BODIES[language](url) };
}

// #58: the amounts as the exit computed them, and no link: the session is over (decision 062).
export function receiptEmailText(receipt: WebSessionReceipt, language: SessionLinkLanguage): EmailText {
  const labels = RECEIPT_LABELS[language];
  const line = (label: string, value: string): string => `${label}${LABEL_SEPARATORS[language]}${value}`;
  const lines = [
    receipt.lotName,
    line(labels.entered, formatTime(receipt.enteredAt, language)),
    line(labels.exited, formatTime(receipt.exitedAt, language)),
    line(labels.duration, formatDuration(receipt.durationMinutes)),
    line(labels.paid, paidText(receipt, language)),
  ];
  if (receipt.unpaidCents > 0) {
    lines.push(line(labels.unpaid, formatMoney(receipt.unpaidCents, language)));
  }
  return { subject: labels.subject(receipt.lotName), body: `${lines.join('\n')}\n\nPalier` };
}

function paidText({ totalCents, cardLast4 }: WebSessionReceipt, language: SessionLinkLanguage): string {
  const amount = formatMoney(totalCents, language);
  return cardLast4 === null ? amount : `${amount} (${RECEIPT_LABELS[language].card(cardLast4)})`;
}

function formatTime(isoTime: string, language: SessionLinkLanguage): string {
  return new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'medium', timeStyle: 'short', timeZone: LOT_TIME_ZONE }).format(new Date(isoTime));
}

function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = String(totalMinutes % MINUTES_PER_HOUR).padStart(2, '0');
  return `${hours} h ${minutes}`;
}

function formatMoney(cents: number, language: SessionLinkLanguage): string {
  return new Intl.NumberFormat(LOCALES[language], { style: 'currency', currency: 'CAD' }).format(cents / CENTS_PER_DOLLAR);
}
