// The minor change under the beacon table, kept apart so each dictionary file stays short.
export const frAisleMinor = {
  title: 'Changer le minor d’une allée',
  intro: 'Après avoir reprogrammé ou remplacé la balise d’une allée, entrez son nouveau minor. La voie de sortie garde le minor 0.',
  aisleLabel: 'Allée',
  aisleOption: 'Niveau %{level}, allée %{aisle} — minor %{minor}',
  minorLabel: 'Nouveau minor',
  submit: 'Changer le minor',
  submitting: 'Changement…',
  changed: 'Reprogrammez la balise de l’allée %{aisle} avec le minor %{minor}.',
  noAisle: 'Aucune allée à changer : ajoutez d’abord une allée.',
};

export const frAisleMinorErrors = {
  VEHICLE_ENTERING: 'Un véhicule vient d’entrer : réessayez dans quelques minutes.',
  TOO_MANY_MINOR_CHANGES: 'Trop de changements de minor en peu de temps. Réessayez dans quelques minutes.',
};
