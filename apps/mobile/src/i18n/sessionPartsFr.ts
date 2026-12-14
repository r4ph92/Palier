import { exitFr } from './exitFr';
import { spotTakenFr } from './spotTakenFr';
import { whereParkedFr } from './whereParkedFr';

// The session screen's own flows, kept apart so fr.ts stays short.
const spotPanelFr = { eyebrow: 'Votre place', place: 'Palier\u00A0%{level} · Allée\u00A0%{aisle}' };
const entryGuidanceFr = { title: 'Où aller', level: 'Palier\u00A0%{level}', close: 'Fermer' };
const lotMapFr = {
  label: 'Plan du stationnement\u00A0: place %{spot} en surbrillance, trajet tracé jusqu’à elle',
  route: 'Trajet\u00A0: %{distance}',
  routeFromEntrance: 'Trajet depuis l’entrée\u00A0: %{distance}',
  noRoute: 'Aucun trajet tracé jusqu’à la place %{spot}',
  offLot: 'Vous êtes à %{distance} du stationnement',
  entrance: 'Entrée',
};

export const sessionPartsFr = { whereParked: whereParkedFr, spotTaken: spotTakenFr, exit: exitFr, spotPanel: spotPanelFr, entryGuidance: entryGuidanceFr, lotMap: lotMapFr };
