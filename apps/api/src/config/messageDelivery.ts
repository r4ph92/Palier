import { readTestSignInEnabled } from './environment.ts';

// none: no text or email leaves Palier and the page offers none; captured: they are kept in memory and shown at /demo/messages (#58, #59).
export const MESSAGE_DELIVERIES = ['none', 'captured'] as const;

export type MessageDelivery = (typeof MESSAGE_DELIVERIES)[number];

// Test environments only, like PAYMENTS_SIMULATION: captured messages carry visitors' numbers and session links.
export function readMessageDelivery(variables: NodeJS.ProcessEnv): MessageDelivery {
  const delivery = parseDelivery(variables['MESSAGE_DELIVERY']);
  if (delivery === 'captured' && !readTestSignInEnabled(variables)) {
    throw new Error('MESSAGE_DELIVERY=captured is only allowed when NODE_ENV is development or test.');
  }
  return delivery;
}

function parseDelivery(rawDelivery: string | undefined): MessageDelivery {
  if (rawDelivery === undefined || rawDelivery === '') {
    return 'none';
  }
  const delivery = MESSAGE_DELIVERIES.find((candidate) => candidate === rawDelivery);
  if (delivery === undefined) {
    throw new Error(`MESSAGE_DELIVERY must be one of ${MESSAGE_DELIVERIES.join(', ')}, got "${rawDelivery}".`);
  }
  return delivery;
}
