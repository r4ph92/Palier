// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { payAndEnter } from '../../src/http/web/page/entryFlow.js';
import { translations } from '../../src/http/web/page/entryText.js';
import { cardEmailOf, confirmParamsOf, WALLET_DETAILS, walletEmailOf } from '../../src/http/web/page/stripeCheckout.js';
import { QR, ScriptedApi, showPage, within } from './fakes/webEntryPage.ts';

const noCheckoutError = { submit: () => Promise.resolve(null), confirm: () => Promise.resolve(null), abandon: () => {} };

// #58 (decision 062): the address comes from the wallet or the card form, rides to Stripe, and the page's language to the intent.
describe('web entry page email', () => {
  it('asks the wallet for the address and keeps the billing address Stripe asked before', () => {
    expect(WALLET_DETAILS).toEqual({ emailRequired: true, billingAddressRequired: true });
  });

  it('puts the shared address on the payment method at confirmation, and nothing when none was shared', () => {
    expect(confirmParamsOf('visiteur@exemple.test')).toEqual({
      return_url: window.location.href,
      payment_method_data: { billing_details: { email: 'visiteur@exemple.test' } },
    });
    expect(confirmParamsOf(null)).toEqual({ return_url: window.location.href });
  });

  it('reads the address the wallet sheet confirmed', () => {
    expect(walletEmailOf({ billingDetails: { email: 'visiteur@exemple.test' } })).toBe('visiteur@exemple.test');
    expect(walletEmailOf({ billingDetails: { email: '' } })).toBeNull();
    expect(walletEmailOf({})).toBeNull();
  });

  it('offers an optional, labelled email field on the card form, blank sharing nothing', () => {
    showPage();
    const form = within<HTMLFormElement>(document, '#card-form');
    const input = within<HTMLInputElement>(form, '#card-email');

    expect(within(form, 'label[for="card-email"]').textContent).toBe(translations.fr.cardEmailLabel);
    expect(input.required).toBe(false);
    expect(input.autocomplete).toBe('email');
    expect(cardEmailOf(form)).toBeNull();
    input.value = '  visiteur@exemple.test ';
    expect(cardEmailOf(form)).toBe('visiteur@exemple.test');
  });

  it('says in the notice, in both languages, that Stripe keeps the address and Palier does not', () => {
    showPage();
    expect(document.querySelector('details')?.textContent).toContain('elle reste chez Stripe, Palier ne la conserve pas');

    showPage('en');
    expect(document.querySelector('details')?.textContent).toContain('it stays with Stripe, and Palier does not keep it');
    expect(document.querySelector('label[for="card-email"]')?.textContent).toBe('Email (optional)');
  });

  it.each(['fr', 'en'] as const)('sends the page language (%s) with the payment', async (language) => {
    const api = new ScriptedApi();

    await payAndEnter({ api, qrContent: QR, checkout: noCheckoutError, page: showPage(language), language });

    expect(api.preparedLanguages).toEqual([language]);
  });
});
