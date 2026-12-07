import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { retryCaptures } from '../../src/domain/exits/retryCaptures.ts';
import { WebReceiptOnPaidCapture } from '../../src/domain/webEntries/WebReceiptOnPaidCapture.ts';
import { FakePaymentAuthorizer } from './fakes/entryFakes.ts';
import { capturedEmails } from './fakes/webEmails.ts';
import { VISITOR_EMAIL, VISITOR_INTENT } from './fakes/webEntryFakes.ts';
import { visitorInParkingDemo, VISITOR_SESSION_ID } from './fakes/webExitScenario.ts';

const MINUTES_1802_TO_2117 = 195;

// #58 (decision 062): the receipt by email once the capture succeeds, with the amounts and no link.
describe('web receipt by email', () => {
  let server: FastifyInstance;

  afterEach(() => server.close());

  async function atTheExitAt2117() {
    const visitor = await visitorInParkingDemo();
    server = visitor.server;
    visitor.advanceMinutes(MINUTES_1802_TO_2117);
    return visitor;
  }

  async function receipts() {
    return (await capturedEmails(server)).filter(({ subject }) => subject.includes('Reçu') || subject.includes('receipt'));
  }

  it('emails the receipt with the amount paid and no link once the exit captures 9,75 $', async () => {
    const { scanExit, cookie } = await atTheExitAt2117();

    await scanExit();

    const [receipt] = await receipts();
    expect(receipt).toMatchObject({ to: VISITOR_EMAIL, subject: 'Reçu Palier : Parking Démo' });
    expect(receipt?.body).toContain('9,75');
    expect(receipt?.body).toContain('3 h 15');
    expect(receipt?.body).toContain('4242');
    expect(receipt?.body).not.toContain('http');
    expect(receipt?.body).not.toContain(cookie.split('=')[1]);
  });

  it('writes the receipt in English when the page was in English at entry', async () => {
    const { scanExit, webEntries } = await atTheExitAt2117();
    webEntries.wallet.languages.set(VISITOR_INTENT, 'en');

    await scanExit();

    const [receipt] = await receipts();
    expect(receipt?.subject).toBe('Palier receipt: Parking Démo');
    expect(receipt?.body).toContain('Paid: $9.75');
  });

  it('sends one receipt however many times the exit QR is scanned', async () => {
    const { scanExit } = await atTheExitAt2117();

    await scanExit();
    await scanExit();

    expect(await receipts()).toHaveLength(1);
  });

  it('sends no receipt while Stripe has not taken the capture, then sends it when the retry takes it', async () => {
    const { scanExit, webEntries } = await atTheExitAt2117();
    webEntries.holds.captureOutcome = 'failed';
    await scanExit();
    expect(await receipts()).toEqual([]);

    webEntries.sessions.closePaid(VISITOR_SESSION_ID, { exitedAt: new Date(2026, 10, 4, 21, 17), capturedCents: 975, surplusPaidCents: 0, unpaidCents: 0 });
    const visitorEmails = webEntries.dependencies.visitorEmails;
    if (visitorEmails === null) {
      throw new Error('The test server sends emails.');
    }
    await new WebReceiptOnPaidCapture({ sessions: webEntries.sessions, visitorEmails, clock: () => new Date() }).paid(VISITOR_SESSION_ID, silentJobLog());

    expect(await receipts()).toEqual([expect.objectContaining({ to: VISITOR_EMAIL, subject: 'Reçu Palier : Parking Démo' })]);
  });

  it('sends nothing for a session the retry paid that is not a web one', async () => {
    const { webEntries } = await atTheExitAt2117();
    const visitorEmails = webEntries.dependencies.visitorEmails;
    if (visitorEmails === null) {
      throw new Error('The test server sends emails.');
    }

    await new WebReceiptOnPaidCapture({ sessions: webEntries.sessions, visitorEmails, clock: () => new Date() }).paid('app-session', silentJobLog());

    expect(await receipts()).toEqual([]);
  });
});

describe('retryCaptures and the paid receipt', () => {
  const pending = { sessionId: 'session-visitor', paymentIntentId: 'pi_visitor_1', amountCents: 975, surplusCents: 0 };

  function retryRun(markedPaid: boolean) {
    const paidCaptures = { paid: vi.fn(() => Promise.resolve()) };
    const repository = { listPending: () => Promise.resolve([pending]), markPaid: () => Promise.resolve(markedPaid) };
    const run = () => retryCaptures({ pending: repository, payments: new FakePaymentAuthorizer(), clock: () => new Date(), paidCaptures }, silentJobLog());
    return { paidCaptures, run };
  }

  it('tells the listener of a session this run paid', async () => {
    const { paidCaptures, run } = retryRun(true);

    await run();

    expect(paidCaptures.paid).toHaveBeenCalledWith('session-visitor', expect.anything());
  });

  it('stays silent when another instance had already paid it', async () => {
    const { paidCaptures, run } = retryRun(false);

    await run();

    expect(paidCaptures.paid).not.toHaveBeenCalled();
  });
});

function silentJobLog() {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
}
