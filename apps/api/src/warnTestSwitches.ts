import type { FastifyBaseLogger } from 'fastify';
import type { MessageDelivery } from './config/messageDelivery.ts';
import type { PaymentsSimulation } from './config/paymentsSimulation.ts';
import type { WalletPassSigning } from './config/walletPassSigning.ts';

export interface TestSwitches {
  readonly demoMode: boolean;
  readonly paymentsSimulation: PaymentsSimulation;
  readonly messageDelivery: MessageDelivery;
  readonly walletPassSigning: WalletPassSigning['kind'];
}

const SIMULATION_WARNINGS: Readonly<Record<PaymentsSimulation, string | null>> = {
  none: null,
  unreachable: 'PAYMENTS_SIMULATION=unreachable: every entry hold fails as if Stripe were down.',
  success: 'PAYMENTS_SIMULATION=success: every entry hold succeeds without calling Stripe (pi_sim_ intents).',
  'capture-unreachable': 'PAYMENTS_SIMULATION=capture-unreachable: entry holds succeed, every capture at the exit fails and stays pending.',
  'surplus-declined': 'PAYMENTS_SIMULATION=surplus-declined: holds and captures succeed, the charge beyond the hold at the exit is refused.',
};

// Every switch that makes the server behave unlike production says so at startup.
export function warnTestSwitches(log: FastifyBaseLogger, { demoMode, paymentsSimulation, messageDelivery, walletPassSigning }: TestSwitches): void {
  if (demoMode) {
    log.warn('DEMO_MODE is on: the demo console is served at /demo/console. Never enable it in production.');
  }
  if (messageDelivery === 'captured') {
    log.warn('MESSAGE_DELIVERY=captured: no text or email leaves Palier; the last 50 are shown at /demo/messages.');
  }
  if (walletPassSigning === 'development') {
    log.warn('WALLET_PASS_SIGNING=development: Wallet passes are signed by a certificate made at startup, which Wallet refuses.');
  }
  const simulationWarning = SIMULATION_WARNINGS[paymentsSimulation];
  if (simulationWarning !== null) {
    log.warn(simulationWarning);
  }
}
