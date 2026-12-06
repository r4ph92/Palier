// Removing an aisle from the lot map page, kept apart so each dictionary file stays short.
export const frAisleRemoval = {
  remove: { shown: 'Retirer l’allée', name: 'Retirer l’allée %{code}' },
  question: 'Retirer l’allée %{code} ?',
  spotsGoing: { one: '%{count} place sera retirée avec elle.', other: '%{count} places seront retirées avec elle.' },
  confirm: { shown: 'Confirmer le retrait', name: 'Confirmer le retrait de l’allée %{code}' },
  removing: 'Retrait…',
  cancel: 'Annuler',
  removed: { one: 'Allée %{code} retirée avec %{count} place.', other: 'Allée %{code} retirée avec %{count} places.' },
};

export const frAisleRemovalErrors = {
  AISLE_IN_USE: 'Allée utilisée — réessayez après la sortie.',
  TOO_MANY_AISLE_REMOVALS: 'Trop de retraits d’allée en peu de temps. Réessayez dans quelques minutes.',
};
