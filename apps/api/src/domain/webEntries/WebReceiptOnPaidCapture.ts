import type { PaidCaptureListener } from '../exits/retryCaptures.ts';
import type { JobLog } from '../JobLog.ts';
import type { Clock } from '../time/Clock.ts';
import { webSessionViewOf } from './findWebSession.ts';
import { deliverQuietly, receiptEmailOf, type VisitorEmails } from './VisitorEmails.ts';
import type { WebSessionFinder } from './WebSessionFinder.ts';

export interface WebReceiptDependencies {
  readonly sessions: Pick<WebSessionFinder, 'findById'>;
  readonly visitorEmails: VisitorEmails;
  readonly clock: Clock;
}

// #58: a web visitor whose capture Stripe took later gets the receipt then; an app session is not found and gets nothing here.
export class WebReceiptOnPaidCapture implements PaidCaptureListener {
  readonly #dependencies: WebReceiptDependencies;

  constructor(dependencies: WebReceiptDependencies) {
    this.#dependencies = dependencies;
  }

  paid(sessionId: string, log: JobLog): Promise<void> {
    return deliverQuietly(() => this.#sendReceipt(sessionId), { sessionId, log, subject: 'receipt email' });
  }

  async #sendReceipt(sessionId: string): Promise<boolean> {
    const { sessions, visitorEmails, clock } = this.#dependencies;
    const record = await sessions.findById(sessionId);
    const receipt = record === null ? null : receiptEmailOf(record, webSessionViewOf(record, clock()));
    return receipt === null ? false : visitorEmails.sendReceipt(receipt);
  }
}
