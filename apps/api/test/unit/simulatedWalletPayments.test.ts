import { describe, expect, it } from 'vitest';
import { SimulatedWalletPayments } from '../../src/infrastructure/stripe/SimulatedWalletPayments.ts';
import { SimulatedPaymentAuthorizer } from '../../src/infrastructure/stripe/SimulatedPaymentAuthorizer.ts';

const hold = { gateId: 'gate-entree-demo', amountCents: 2500, destinationAccountId: null };

describe('simulated wallet payments', () => {
  it('counts a hold it prepared as authorized, on the test card 4242', async () => {
    const wallet = new SimulatedWalletPayments();

    const { paymentIntentId, clientSecret } = await wallet.prepare(hold);

    expect(clientSecret).toBeNull();
    expect(paymentIntentId).toMatch(/^pi_sim_web_[A-Za-z0-9]+$/);
    expect(await wallet.findAuthorized(paymentIntentId, hold)).toMatchObject({ cardLast4: '4242' });
  });

  it('refuses a hold it never prepared, or one for another amount', async () => {
    const wallet = new SimulatedWalletPayments();
    const { paymentIntentId } = await wallet.prepare(hold);

    expect(await wallet.findAuthorized('pi_sim_web_unknown', hold)).toBeNull();
    expect(await wallet.findAuthorized(paymentIntentId, { ...hold, amountCents: 100 })).toBeNull();
  });

  it('prepares holds the simulated authorizer releases, so a full lot or the cancellation job frees them', async () => {
    const { paymentIntentId } = await new SimulatedWalletPayments().prepare(hold);

    expect(await new SimulatedPaymentAuthorizer().cancel(paymentIntentId)).toBe('released');
  });
});
