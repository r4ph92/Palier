import type Stripe from 'stripe';
import { describe, expect, it } from 'vitest';
import { StripeWalletPayments, type WalletIntent, type WalletStripeApi } from '../../src/infrastructure/stripe/StripeWalletPayments.ts';
import type { WalletHoldRequest } from '../../src/domain/webEntries/WalletPayments.ts';
import { LAVOIE_ACCOUNT } from './fakes/entryFakes.ts';
import { entreeDemo } from './fakes/gateFixtures.ts';

const PUBLISHABLE_KEY = 'pk_test_palier';
const hold: WalletHoldRequest = { gateId: entreeDemo.id, amountCents: 2500, destinationAccountId: LAVOIE_ACCOUNT };

const authorizedIntent: WalletIntent = {
  status: 'requires_capture',
  amount: 2500,
  currency: 'cad',
  capture_method: 'manual',
  setup_future_usage: 'off_session',
  customer: 'cus_visitor',
  payment_method: { card: { last4: '4242' } },
  metadata: { kind: 'web-entry', gateId: entreeDemo.id },
  transfer_data: { destination: LAVOIE_ACCOUNT },
};

class FakeWalletStripe implements WalletStripeApi {
  readonly createdCustomers: Stripe.CustomerCreateParams[] = [];
  readonly createdIntents: Stripe.PaymentIntentCreateParams[] = [];
  intent: WalletIntent | Error = authorizedIntent;
  createFails = false;

  readonly customers = {
    create: (params: Stripe.CustomerCreateParams) => {
      this.createdCustomers.push(params);
      return Promise.resolve({ id: 'cus_visitor' });
    },
  };

  readonly paymentIntents = {
    create: (params: Stripe.PaymentIntentCreateParams) => {
      if (this.createFails) {
        return Promise.reject(new Error('Stripe unreachable'));
      }
      this.createdIntents.push(params);
      return Promise.resolve({ id: 'pi_visitor', client_secret: 'pi_visitor_secret_1' });
    },
    retrieve: () => (this.intent instanceof Error ? Promise.reject(this.intent) : Promise.resolve(this.intent)),
  };
}

function walletWith(stripe = new FakeWalletStripe()) {
  return { stripe, wallet: new StripeWalletPayments(stripe, PUBLISHABLE_KEY) };
}

describe('Stripe wallet payments', () => {
  it('hands the page the publishable key, never the secret one', () => {
    expect(walletWith().wallet.checkout).toEqual({ kind: 'stripe', publishableKey: PUBLISHABLE_KEY });
  });

  // Q44: without the card saved for off-session use, nothing beyond the 25,00 $ hold could ever be billed (#51).
  it('saves the visitor card on a new customer for off-session use, holding 25,00 $ for Stationnements Lavoie', async () => {
    const { stripe, wallet } = walletWith();

    const prepared = await wallet.prepare(hold, 'fr');

    expect(prepared).toEqual({ paymentIntentId: 'pi_visitor', clientSecret: 'pi_visitor_secret_1' });
    expect(stripe.createdCustomers).toEqual([{ metadata: { kind: 'web-entry' } }]);
    expect(stripe.createdIntents).toEqual([
      {
        amount: 2500,
        currency: 'cad',
        customer: 'cus_visitor',
        allowed_payment_method_types: ['card'],
        capture_method: 'manual',
        setup_future_usage: 'off_session',
        metadata: { kind: 'web-entry', gateId: entreeDemo.id, language: 'fr' },
        transfer_data: { destination: LAVOIE_ACCOUNT },
      },
    ]);
  });

  // #58: the language the emails are written in rides with the payment, beside the address Stripe keeps.
  it('keeps the page language on the intent', async () => {
    const { stripe, wallet } = walletWith();

    await wallet.prepare(hold, 'en');

    expect(stripe.createdIntents[0]?.metadata).toEqual({ kind: 'web-entry', gateId: entreeDemo.id, language: 'en' });
  });

  it('reads the address the wallet shared and the page language back from Stripe', async () => {
    const { stripe, wallet } = walletWith();
    stripe.intent = { ...authorizedIntent, payment_method: { billing_details: { email: 'visiteur@exemple.test' } }, metadata: { ...authorizedIntent.metadata, language: 'en' } };

    expect(await wallet.contactOf('pi_visitor')).toEqual({ email: 'visiteur@exemple.test', language: 'en' });
  });

  it.each([
    ['no address was shared', { ...authorizedIntent, payment_method: { billing_details: { email: null } } }],
    ['the address is blank', { ...authorizedIntent, payment_method: { billing_details: { email: '' } } }],
    ['the intent is not a web entry', { ...authorizedIntent, payment_method: { billing_details: { email: 'visiteur@exemple.test' } }, metadata: {} }],
  ])('answers no address when %s', async (_case, intent: WalletIntent) => {
    const { stripe, wallet } = walletWith();
    stripe.intent = intent;

    expect(await wallet.contactOf('pi_visitor')).toBeNull();
  });

  it('keeps the hold on the platform in demo mode when the operator has no account', async () => {
    const { stripe, wallet } = walletWith();

    await wallet.prepare({ ...hold, destinationAccountId: null }, 'fr');

    expect(stripe.createdIntents[0]).not.toHaveProperty('transfer_data');
  });

  it('refuses PAYMENTS_UNAVAILABLE when Stripe cannot create the intent', async () => {
    const { stripe, wallet } = walletWith();
    stripe.createFails = true;

    await expect(wallet.prepare(hold, 'fr')).rejects.toMatchObject({ reason: 'PAYMENTS_UNAVAILABLE' });
  });

  it('answers the customer and the card of an intent the visitor authorized', async () => {
    const { wallet } = walletWith();

    expect(await wallet.findAuthorized('pi_visitor', hold)).toEqual({ customerId: 'cus_visitor', cardLast4: '4242' });
  });

  it.each([
    ['not authorized yet', { status: 'requires_payment_method' }],
    ['already cancelled', { status: 'canceled' }],
    ['made for another purpose', { metadata: {} }],
    ['made at another gate', { metadata: { kind: 'web-entry', gateId: 'another-gate' } }],
    ['for another amount', { amount: 100 }],
    ['captured at once', { capture_method: 'automatic' }],
    ['without the card saved for off-session use', { setup_future_usage: null }],
    ['saved for on-session use only', { setup_future_usage: 'on_session' }],
    ['paying another account', { transfer_data: { destination: 'acct_other' } }],
    ['paying the platform when Lavoie is due', { transfer_data: null }],
    ['without a customer', { customer: null }],
  ] satisfies [string, Partial<WalletIntent>][])('refuses an intent %s', async (_case, change) => {
    const { stripe, wallet } = walletWith();
    stripe.intent = { ...authorizedIntent, ...change };

    expect(await wallet.findAuthorized('pi_visitor', hold)).toBeNull();
  });

  it('refuses an intent Stripe does not know', async () => {
    const { stripe, wallet } = walletWith();
    stripe.intent = Object.assign(new Error('No such payment_intent'), { code: 'resource_missing' });

    expect(await wallet.findAuthorized('pi_unknown', hold)).toBeNull();
  });

  it('refuses PAYMENTS_UNAVAILABLE when Stripe cannot answer', async () => {
    const { stripe, wallet } = walletWith();
    stripe.intent = new Error('timeout');

    await expect(wallet.findAuthorized('pi_visitor', hold)).rejects.toMatchObject({ reason: 'PAYMENTS_UNAVAILABLE' });
  });
});
