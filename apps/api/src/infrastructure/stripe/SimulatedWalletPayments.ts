import { randomUUID } from 'node:crypto';
import type { WebCheckout } from '@palier/shared-types';
import type { AuthorizedWalletHold, PreparedWalletHold, WalletHoldRequest, WalletPayments } from '../../domain/webEntries/WalletPayments.ts';

// pi_sim_ like the app's simulated holds, so SimulatedPaymentAuthorizer releases these too (the cancellation job, a full lot).
const SIMULATED_INTENT_PREFIX = 'pi_sim_web_';
const SIMULATED_CARD_LAST4 = '4242';

// PAYMENTS_SIMULATION without Stripe keys: the page shows one test button and every prepared hold counts as authorized.
// Prepared holds live in memory: a restart between the tap and the entry refuses that entry, as an unknown intent would be.
export class SimulatedWalletPayments implements WalletPayments {
  readonly checkout: WebCheckout = { kind: 'simulated' };
  readonly #prepared = new Map<string, WalletHoldRequest>();

  prepare(request: WalletHoldRequest): Promise<PreparedWalletHold> {
    // Without hyphens, so the id passes the same pattern as a Stripe one.
    const paymentIntentId = `${SIMULATED_INTENT_PREFIX}${randomUUID().replaceAll('-', '')}`;
    this.#prepared.set(paymentIntentId, request);
    return Promise.resolve({ paymentIntentId, clientSecret: null });
  }

  findAuthorized(paymentIntentId: string, expected: WalletHoldRequest): Promise<AuthorizedWalletHold | null> {
    const prepared = this.#prepared.get(paymentIntentId);
    const matches = prepared !== undefined && prepared.gateId === expected.gateId && prepared.amountCents === expected.amountCents;
    const customerId = `cus_sim_web_${paymentIntentId.slice(SIMULATED_INTENT_PREFIX.length)}`;
    return Promise.resolve(matches ? { customerId, cardLast4: SIMULATED_CARD_LAST4 } : null);
  }
}
