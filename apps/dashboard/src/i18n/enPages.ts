import { enAisleMinor, enAisleMinorErrors } from './enAisleMinor.ts';
import { enAisleRemoval, enAisleRemovalErrors } from './enAisleRemoval.ts';
import { enLevelRemoval, enLevelRemovalErrors } from './enLevelRemoval.ts';
import { enExits } from './enExits.ts';
import { enEquipment } from './enEquipment.ts';
import { enGateErrors } from './enGateErrors.ts';
import { enGates } from './enGates.ts';
import { enMap } from './enMap.ts';
import { enPricingHistory } from './enPricingHistory.ts';
import { enPublication, enPublicationErrors } from './enPublication.ts';
import { enSessionErrors, enSessions } from './enSessions.ts';
import { enStaleSessionErrors, enStaleSessions } from './enStaleSessions.ts';
import { enSpotsToCheck } from './enSpotsToCheck.ts';

// The pages of a lot, gathered so the main dictionary stays short.
export const enPageTexts = {
  spotsToCheck: enSpotsToCheck,
  sessions: enSessions,
  staleSessions: enStaleSessions,
  exits: enExits,
  map: enMap,
  aisleMinor: enAisleMinor,
  aisleRemoval: enAisleRemoval,
  levelRemoval: enLevelRemoval,
  equipment: enEquipment,
  gates: enGates,
  publication: enPublication,
  pricingHistory: enPricingHistory,
};

export const enPageErrors = { ...enSessionErrors, ...enStaleSessionErrors, ...enGateErrors, ...enPublicationErrors, ...enAisleMinorErrors, ...enAisleRemovalErrors, ...enLevelRemovalErrors };
