import Stripe from 'stripe';
import type { PaymentsSimulation } from './config/paymentsSimulation.ts';
import type { PaymentAuthorizer } from './domain/entries/PaymentAuthorizer.ts';
import { entryPolicyFor } from './domain/payments/EntryPolicy.ts';
import type { Clock } from './domain/time/Clock.ts';
import type { WalletPayments } from './domain/webEntries/WalletPayments.ts';
import type { WebSessionMessaging } from './domain/webEntries/WebSessionMessaging.ts';
import type { WebWalletPasses } from './domain/walletPasses/WebWalletPasses.ts';
import { WebEntryAdmission } from './domain/webEntries/WebEntryAdmission.ts';
import { VisitorEmails } from './domain/webEntries/VisitorEmails.ts';
import { WebReceiptOnPaidCapture } from './domain/webEntries/WebReceiptOnPaidCapture.ts';
import type { PaidCaptureListener } from './domain/exits/retryCaptures.ts';
import type { WebEntryRouteDependencies, WebPayments } from './http/web/webEntryRoutes.ts';
import type { Database } from './infrastructure/postgres/database.ts';
import { PostgresEntryGateRepository } from './infrastructure/postgres/PostgresEntryGateRepository.ts';
import { PostgresExitRepository } from './infrastructure/postgres/PostgresExitRepository.ts';
import { PostgresWebSessionFinder } from './infrastructure/postgres/PostgresWebSessionFinder.ts';
import { PostgresWebSessionRepository } from './infrastructure/postgres/PostgresWebSessionRepository.ts';
import { SimulatedGateCommander } from './infrastructure/postgres/SimulatedGateCommander.ts';
import { SimulatedWalletPayments } from './infrastructure/stripe/SimulatedWalletPayments.ts';
import { StripeWalletPayments } from './infrastructure/stripe/StripeWalletPayments.ts';

export interface StripeKeys {
  readonly secret: string | null;
  readonly publishable: string | null;
}

export interface WebEntryComposition {
  readonly database: Database;
  readonly stripeKeys: StripeKeys;
  readonly demoMode: boolean;
  readonly paymentsSimulation: PaymentsSimulation;
  // The app's authorizer: it releases the visitor's hold when the entry cannot happen, and the cancellation job uses it too.
  readonly holds: PaymentAuthorizer | null;
  readonly clock: Clock;
  readonly secureCookies: boolean;
  readonly messaging: WebSessionMessaging | null;
  readonly walletPasses: WebWalletPasses | null;
}

export function composeWebEntries(composition: WebEntryComposition): WebEntryRouteDependencies {
  const { database, demoMode, clock, secureCookies, messaging, walletPasses } = composition;
  const payments = webPaymentsOf(composition);
  return {
    gates: { gates: new PostgresEntryGateRepository(database), policy: entryPolicyFor(demoMode) },
    payments,
    // Captured even when the wallet is off: a visitor already inside still leaves, and an unreachable Stripe leaves the capture pending.
    exits: { exits: new PostgresExitRepository(database), payments: composition.holds },
    sessions: new PostgresWebSessionFinder(database),
    clock,
    secureCookies,
    messaging,
    walletPasses,
    visitorEmails: visitorEmailsOf(payments, messaging),
  };
}

// Exported for the capture retry and the tests. Stripe holds the address, so without payments there is nothing to send to.
export function visitorEmailsOf(payments: WebPayments | null, messaging: WebSessionMessaging | null): VisitorEmails | null {
  if (payments === null || messaging === null) {
    return null;
  }
  return new VisitorEmails({ contacts: payments.wallet, emails: messaging.emails, webOrigin: messaging.webOrigin });
}

function webPaymentsOf({ database, stripeKeys, paymentsSimulation, holds, clock }: WebEntryComposition): WebPayments | null {
  const wallet = walletPayments(stripeKeys, paymentsSimulation);
  if (wallet === null || holds === null) {
    return null;
  }
  const sessions = new PostgresWebSessionRepository(database, clock);
  return { wallet, admission: new WebEntryAdmission({ wallet, holds, sessions, gateCommander: new SimulatedGateCommander(database) }) };
}

// Exported for its test. Any simulation but an unreachable Stripe pays without Stripe; a real wallet needs both test keys.
export function walletPayments(keys: StripeKeys, simulation: PaymentsSimulation): WalletPayments | null {
  if (simulation === 'unreachable') {
    return null;
  }
  if (simulation !== 'none') {
    return new SimulatedWalletPayments();
  }
  if (keys.secret === null || keys.publishable === null) {
    return null;
  }
  return new StripeWalletPayments(new Stripe(keys.secret), keys.publishable);
}

// #58: the capture retry's hook, so a web visitor paid late still gets the receipt.
export function webReceiptListener({ sessions, visitorEmails, clock }: WebEntryRouteDependencies): PaidCaptureListener | undefined {
  return visitorEmails === null ? undefined : new WebReceiptOnPaidCapture({ sessions, visitorEmails, clock });
}
