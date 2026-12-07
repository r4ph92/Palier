import { describe, expect, it } from 'vitest';
import { EntryRefusedError } from '../../src/domain/entries/EntryRefusedError.ts';
import { hashSessionToken } from '../../src/domain/sessions/sessionTokens.ts';
import type { WebEligibleEntry } from '../../src/domain/webEntries/checkWebEntry.ts';
import { WebEntryAdmission } from '../../src/domain/webEntries/WebEntryAdmission.ts';
import { FakeGateCommander, FakePaymentAuthorizer, LAVOIE_ACCOUNT, fakeSessionId, silentLog, type Journal } from './fakes/entryFakes.ts';
import { entreeDemo } from './fakes/gateFixtures.ts';
import { FakeWalletPayments, FakeWebSessionRepository, VISITOR_INTENT } from './fakes/webEntryFakes.ts';

const parkingDemoEntry: WebEligibleEntry = {
  gate: { id: entreeDemo.id, lotId: entreeDemo.lotId, lotName: 'Parking Démo' },
  freeSpotCount: 3,
  pricing: { incrementCents: 75, incrementMinutes: 15, dailyCapCents: 2500 },
  hold: { gateId: entreeDemo.id, amountCents: 2500, destinationAccountId: LAVOIE_ACCOUNT },
};

async function paidAdmission() {
  const journal: Journal = [];
  const wallet = new FakeWalletPayments(journal);
  const holds = new FakePaymentAuthorizer(journal);
  const sessions = new FakeWebSessionRepository(journal);
  const gateCommander = new FakeGateCommander(journal);
  const admission = new WebEntryAdmission({ wallet, holds, sessions, gateCommander });
  await wallet.prepare(parkingDemoEntry.hold, 'fr');
  journal.length = 0;
  const admit = (paymentIntentId = VISITOR_INTENT) => admission.admit({ entry: parkingDemoEntry, paymentIntentId }, log);
  const log = silentLog();
  return { journal, wallet, holds, sessions, gateCommander, admit, log };
}

describe('web entry admission', () => {
  it('reads the authorized hold, then assigns A-1, then opens Entrée Démo', async () => {
    const { journal, gateCommander, admit } = await paidAdmission();

    const admitted = await admit();

    expect(admitted).toMatchObject({ kind: 'opened', spot: { number: 'A-1', levelCode: 'P1', aisleCode: 'A' } });
    expect(journal).toEqual(['find-hold', 'open-web-session', 'open-gate']);
    expect(gateCommander.opened).toEqual([{ gateId: entreeDemo.id, lotId: entreeDemo.lotId, sessionId: fakeSessionId(1) }]);
  });

  it('opens a session without account carrying the hold, its customer, its card and only the hash of the token it hands out', async () => {
    const { sessions, admit } = await paidAdmission();

    const { webToken } = await admit();

    expect(webToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(sessions.drafts).toEqual([
      {
        lotId: entreeDemo.lotId,
        entryGateId: entreeDemo.id,
        authorizedCents: 2500,
        pricing: parkingDemoEntry.pricing,
        paymentIntentId: VISITOR_INTENT,
        customerId: 'cus_visitor',
        cardLast4: '4242',
        webTokenHash: hashSessionToken(webToken ?? ''),
      },
    ]);
  });

  it('cancels the authorization and opens nothing when the last spot went between the payment and the assignment', async () => {
    const { journal, holds, sessions, gateCommander, admit } = await paidAdmission();
    sessions.takeEverySpot();

    await expect(admit()).rejects.toMatchObject({ reason: 'LOT_FULL', holdReleased: true });
    expect(holds.cancelled).toEqual([VISITOR_INTENT]);
    expect(gateCommander.opened).toEqual([]);
    expect(journal).toEqual(['find-hold', 'open-web-session', 'cancel-intent']);
  });

  it('says the hold is not released yet when Stripe could not cancel it', async () => {
    const { holds, sessions, admit, log } = await paidAdmission();
    sessions.takeEverySpot();
    holds.release = 'failed';

    await expect(admit()).rejects.toMatchObject({ reason: 'LOT_FULL', holdReleased: false });
    expect(log.errors).toHaveLength(1);
  });

  it.each([
    ['an intent Stripe never authorized for this entry', 'pi_forged'],
    ['an empty intent id', ''],
  ])('refuses PAYMENT_NOT_AUTHORIZED for %s, before taking a spot', async (_case, paymentIntentId) => {
    const { journal, admit } = await paidAdmission();

    await expect(admit(paymentIntentId)).rejects.toMatchObject({ reason: 'PAYMENT_NOT_AUTHORIZED' });
    expect(journal).toEqual(['find-hold']);
  });

  it('hands the same spot back when the page sends the payment again, without a second opening or a new token', async () => {
    const { gateCommander, admit } = await paidAdmission();
    await admit();

    const replay = await admit();

    expect(replay).toEqual({ kind: 'replayed', sessionId: fakeSessionId(1), spot: { number: 'A-1', levelCode: 'P1', aisleCode: 'A' }, webToken: null });
    expect(gateCommander.opened).toHaveLength(1);
  });

  it('frees the spot and cancels the authorization when the barrier command fails', async () => {
    const { journal, holds, sessions, gateCommander, admit } = await paidAdmission();
    gateCommander.fails = true;

    await expect(admit()).rejects.toThrow('gate_command insert failed');
    expect(sessions.cancelled).toEqual([fakeSessionId(1)]);
    expect(holds.cancelled).toEqual([VISITOR_INTENT]);
    expect(journal).toEqual(['find-hold', 'open-web-session', 'open-gate', 'cancel-web-session', 'cancel-intent']);
  });

  it('cancels the authorization when the lot refuses after the payment', async () => {
    const { holds, sessions, gateCommander, admit } = await paidAdmission();
    sessions.refusal = new EntryRefusedError('LOT_NOT_IN_SERVICE');

    await expect(admit()).rejects.toMatchObject({ reason: 'LOT_NOT_IN_SERVICE' });
    expect(holds.cancelled).toEqual([VISITOR_INTENT]);
    expect(gateCommander.opened).toEqual([]);
  });

  it('refuses a payment whose session was cancelled, so a released hold never opens a second entry', async () => {
    const { sessions, gateCommander, admit } = await paidAdmission();
    gateCommander.fails = true;
    await admit().catch(() => undefined);
    gateCommander.fails = false;

    await expect(admit()).rejects.toMatchObject({ reason: 'PAYMENT_NOT_AUTHORIZED' });
    expect(sessions.drafts).toHaveLength(1);
  });
});
