import type { frAisleRemoval, frAisleRemovalErrors } from './frAisleRemoval.ts';

export const enAisleRemoval: typeof frAisleRemoval = {
  remove: { shown: 'Remove aisle', name: 'Remove aisle %{code}' },
  question: 'Remove aisle %{code}?',
  spotsGoing: { one: '%{count} spot will be removed with it.', other: '%{count} spots will be removed with it.' },
  confirm: { shown: 'Confirm removal', name: 'Confirm removal of aisle %{code}' },
  removing: 'Removing…',
  cancel: 'Cancel',
  removed: { one: 'Aisle %{code} removed with %{count} spot.', other: 'Aisle %{code} removed with %{count} spots.' },
};

export const enAisleRemovalErrors: typeof frAisleRemovalErrors = {
  AISLE_IN_USE: 'Aisle in use — try again after the vehicle leaves.',
  TOO_MANY_AISLE_REMOVALS: 'Too many aisle removals in a short time. Try again in a few minutes.',
};
