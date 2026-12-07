import type { AssignedSpot, WebSessionReceipt, WebSessionView } from '@palier/shared-types';
import type { EmailSender } from '../messages/EmailSender.ts';
import type { JobLog } from '../JobLog.ts';
import { sessionLinkUrl, type SessionLinkLanguage } from './sessionLinkText.ts';
import type { VisitorContacts } from './VisitorContacts.ts';
import type { WebSessionRecord } from './WebSessionFinder.ts';
import { entryLinkEmailText, receiptEmailText, type EmailText } from './visitorEmailText.ts';

export interface VisitorEmailDependencies {
  readonly contacts: VisitorContacts;
  readonly emails: EmailSender;
  // WEB_ORIGIN, never the request's Host header (decision 060).
  readonly webOrigin: string;
}

export interface EntryLinkEmail {
  readonly paymentIntentId: string;
  readonly spot: AssignedSpot;
  readonly lotName: string;
  readonly token: string;
}

export interface ReceiptEmail {
  readonly sessionId: string;
  readonly paymentIntentId: string;
  readonly receipt: WebSessionReceipt;
}

// #58: the session link at entry and the receipt once paid, to the address Stripe holds; a visitor who shared none gets nothing.
export class VisitorEmails {
  readonly #dependencies: VisitorEmailDependencies;

  constructor(dependencies: VisitorEmailDependencies) {
    this.#dependencies = dependencies;
  }

  // Each answers whether an email left: false when the visitor shared no address.
  async sendEntryLink({ paymentIntentId, spot, lotName, token }: EntryLinkEmail): Promise<boolean> {
    const url = sessionLinkUrl({ webOrigin: this.#dependencies.webOrigin, token });
    return this.#send(paymentIntentId, (language) => entryLinkEmailText({ spot, lotName, url }, language));
  }

  async sendReceipt({ paymentIntentId, receipt }: ReceiptEmail): Promise<boolean> {
    return this.#send(paymentIntentId, (language) => receiptEmailText(receipt, language));
  }

  async #send(paymentIntentId: string, textIn: (language: SessionLinkLanguage) => EmailText): Promise<boolean> {
    const contact = await this.#dependencies.contacts.contactOf(paymentIntentId);
    if (contact === null) {
      return false;
    }
    await this.#dependencies.emails.send({ to: contact.email, ...textIn(contact.language) });
    return true;
  }
}

// A paid session's receipt, at the web exit and when the capture retry takes a pending one.
export function receiptEmailOf({ id, paymentIntentId }: WebSessionRecord, view: WebSessionView): ReceiptEmail | null {
  if (view.kind !== 'receipt' || paymentIntentId === null) {
    return null;
  }
  return { sessionId: id, paymentIntentId, receipt: view };
}

export interface EmailDelivery {
  readonly sessionId: string;
  readonly log: JobLog;
  // What the log calls it: « session link », « receipt ».
  readonly subject: string;
}

// Never throws, so neither the visitor's answer nor the capture job depends on Stripe or the provider. Only the session id and the
// channel reach the log: an error from Stripe or the provider may quote the address.
export async function deliverQuietly(send: () => Promise<boolean>, { sessionId, log, subject }: EmailDelivery): Promise<void> {
  try {
    if (await send()) {
      log.info({ sessionId, channel: 'email' }, `${subject} sent`);
    }
  } catch {
    log.warn({ sessionId, channel: 'email' }, `${subject} not sent`);
  }
}
