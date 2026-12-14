import type { Translations } from './fr';

export const accountEn: Translations['account'] = {
  title: 'Account',
  profile: 'Palier profile',
  vehiclesHint: 'Plates and parking preferences',
  receiptsHint: 'Payment history',
  signOut: 'Sign out',
  signingOut: 'Signing out…',
  paymentMethod: 'Payment method',
  cardLoading: 'Loading card',
  cardNone: 'No card saved.',
  cardUnavailable: 'Card unavailable right now.',
  vehicles: 'My vehicles',
};

export const receiptsEn: Translations['receipts'] = {
  title: 'Receipts',
  back: 'Back',
  loading: 'Loading receipts',
  empty: 'No receipts yet.',
  emptyHint: 'You’ll find your receipt here after each payment.',
  entry: 'Entry',
  exit: 'Exit',
  duration: 'Duration',
  pricePerIncrement: 'Price per increment',
  increments: 'Increments',
  total: 'Total',
  capped: 'Daily cap',
  card: 'Card',
  cardEnding: 'Card ending in %{last4}',
};
