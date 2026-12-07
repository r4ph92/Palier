import { frAisleMinor, frAisleMinorErrors } from './frAisleMinor.ts';
import { frAisleRemoval, frAisleRemovalErrors } from './frAisleRemoval.ts';
import { frLevelRemoval, frLevelRemovalErrors } from './frLevelRemoval.ts';
import { frExits } from './frExits.ts';
import { frEquipment } from './frEquipment.ts';
import { frGateErrors } from './frGateErrors.ts';
import { frGates } from './frGates.ts';
import { frMap } from './frMap.ts';
import { frPricingHistory } from './frPricingHistory.ts';
import { frPublication, frPublicationErrors } from './frPublication.ts';
import { frSessionErrors, frSessions } from './frSessions.ts';
import { frStaleSessionErrors, frStaleSessions } from './frStaleSessions.ts';
import { frSpotsToCheck } from './frSpotsToCheck.ts';

// The pages of a lot, gathered so the main dictionary stays short.
export const frPageTexts = {
  spotsToCheck: frSpotsToCheck,
  sessions: frSessions,
  staleSessions: frStaleSessions,
  exits: frExits,
  map: frMap,
  aisleMinor: frAisleMinor,
  aisleRemoval: frAisleRemoval,
  levelRemoval: frLevelRemoval,
  equipment: frEquipment,
  gates: frGates,
  publication: frPublication,
  pricingHistory: frPricingHistory,
};

export const frPageErrors = { ...frSessionErrors, ...frStaleSessionErrors, ...frGateErrors, ...frPublicationErrors, ...frAisleMinorErrors, ...frAisleRemovalErrors, ...frLevelRemovalErrors };
