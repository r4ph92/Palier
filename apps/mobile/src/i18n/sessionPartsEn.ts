import type { Translations } from './fr';
import { exitEn } from './exitEn';
import { spotTakenEn } from './spotTakenEn';
import { whereParkedEn } from './whereParkedEn';

const spotPanelEn: Translations['session']['spotPanel'] = { eyebrow: 'Your spot', place: 'Level\u00A0%{level} · Aisle\u00A0%{aisle}' };

const entryGuidanceEn: Translations['session']['entryGuidance'] = { title: 'Where to go', level: 'Level\u00A0%{level}', close: 'Close' };

const lotMapEn: Translations['session']['lotMap'] = {
  label: 'Parking plan: spot %{spot} highlighted, route drawn to it',
  route: 'Route: %{distance}',
  routeFromEntrance: 'Route from the entrance: %{distance}',
  noRoute: 'No route drawn to spot %{spot}',
  offLot: 'You are %{distance} from the lot',
  entrance: 'Entrance',
};

export const sessionPartsEn: Pick<Translations['session'], 'whereParked' | 'spotTaken' | 'exit' | 'spotPanel' | 'entryGuidance' | 'lotMap'> = {
  whereParked: whereParkedEn,
  spotTaken: spotTakenEn,
  exit: exitEn,
  spotPanel: spotPanelEn,
  entryGuidance: entryGuidanceEn,
  lotMap: lotMapEn,
};
