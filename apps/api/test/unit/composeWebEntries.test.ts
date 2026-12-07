import { describe, expect, it } from 'vitest';
import { walletPayments } from '../../src/composeWebEntries.ts';
import { stripePublishableTestKey } from '../../src/config/stripeTestKey.ts';
import { SimulatedWalletPayments } from '../../src/infrastructure/stripe/SimulatedWalletPayments.ts';
import { StripeWalletPayments } from '../../src/infrastructure/stripe/StripeWalletPayments.ts';

const TEST_KEYS = { secret: 'sk_test_palier', publishable: 'pk_test_palier' };

describe('web entry payments composition', () => {
  it('pays with Stripe when both test keys are set', () => {
    expect(walletPayments(TEST_KEYS, 'none')).toBeInstanceOf(StripeWalletPayments);
  });

  it.each([
    ['the secret key', { ...TEST_KEYS, secret: null }],
    ['the publishable key', { ...TEST_KEYS, publishable: null }],
  ])('takes no payment without %s', (_missing, keys) => {
    expect(walletPayments(keys, 'none')).toBeNull();
  });

  it('pays without Stripe in the success simulation', () => {
    expect(walletPayments({ secret: null, publishable: null }, 'success')).toBeInstanceOf(SimulatedWalletPayments);
  });

  it('takes no payment while Stripe is simulated unreachable', () => {
    expect(walletPayments(TEST_KEYS, 'unreachable')).toBeNull();
  });
});

describe('Stripe publishable key', () => {
  it('reads a test key', () => {
    expect(stripePublishableTestKey({ STRIPE_PUBLISHABLE_KEY: 'pk_test_palier' })).toBe('pk_test_palier');
  });

  it('reads an empty key as none', () => {
    expect(stripePublishableTestKey({ STRIPE_PUBLISHABLE_KEY: '' })).toBeNull();
  });

  it('refuses a live key, so the page never takes a real payment', () => {
    expect(() => stripePublishableTestKey({ STRIPE_PUBLISHABLE_KEY: 'pk_live_palier' })).toThrow('pk_test_');
  });
});
