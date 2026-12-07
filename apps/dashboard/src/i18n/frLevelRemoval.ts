// Removing a level from the lot map page, kept apart so each dictionary file stays short.
export const frLevelRemoval = {
  remove: { shown: 'Retirer le niveau', name: 'Retirer le niveau %{code}' },
  question: 'Retirer le niveau %{code} ?',
  noAisles: 'Il n’a aucune allée.',
  aislesGoing: { one: 'Allée retirée avec lui : %{aisles} %{spots}.', other: 'Allées retirées avec lui : %{aisles} %{spots}.' },
  spots: { one: '(%{count} place)', other: '(%{count} places)' },
  exitLaneMoves: 'La voie de sortie passera au niveau %{code}.',
  exitLaneGoes: 'La voie de sortie sera retirée avec lui.',
  confirm: { shown: 'Confirmer le retrait', name: 'Confirmer le retrait du niveau %{code}' },
  removing: 'Retrait…',
  cancel: 'Annuler',
  removed: 'Niveau %{code} retiré.',
};

export const frLevelRemovalErrors = {
  LEVEL_IN_USE: 'Niveau utilisé — réessayez après la sortie.',
  ONLINE_LOT_KEEPS_A_LEVEL: 'Un stationnement en ligne garde au moins un niveau.',
  TOO_MANY_LEVEL_REMOVALS: 'Trop de retraits de niveau en peu de temps. Réessayez dans quelques minutes.',
};
