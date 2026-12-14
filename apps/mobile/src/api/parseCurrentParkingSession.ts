import type { CurrentParkingSession } from '@palier/shared-types';
import { ACTIVE_ENTRY_SESSION_STATES } from '@palier/shared-types/entries';
import { asRecord } from './asRecord';
import { isInstant } from './isInstant';
import { isNonNegativeInteger } from './isNonNegativeInteger';
import { PalierUnreachableError } from './LotsClient';
import { isSpot } from './parseEntry';
import { parseBeaconMajor, parseLevelPlan } from './parseLevelPlan';
import { parseLotMap } from './parseLotMap';
import { parseParkedQuestion } from './parseParkedQuestion';

const ACTIVE_STATES: readonly unknown[] = ACTIVE_ENTRY_SESSION_STATES;

type GuidanceField = 'beaconMajor' | 'exitBeaconFallback' | 'levelPlan' | 'lotMap' | 'entryAisleCode' | 'question';

// Everything the session needs; the guidance fields are read apart, so an older API or a bad plan still gives the driver their session.
type SessionCore = Omit<CurrentParkingSession, GuidanceField>;

export function parseCurrentParkingSession(body: unknown): CurrentParkingSession | null {
  const session = typeof body === 'object' && body !== null ? (body as Record<string, unknown>)['session'] : undefined;
  if (session === null) {
    return null;
  }
  if (!isSessionCore(session)) {
    throw new PalierUnreachableError('unexpected response body');
  }
  const { sessionId, state, lotName, spot, enteredAt, elapsedMinutes, amountCents, dailyCapCents } = session;
  return { sessionId, state, lotName, spot, enteredAt, elapsedMinutes, amountCents, dailyCapCents, ...guidanceOf(session) };
}

// Each field absent from an older API reads as nothing to guide with.
function guidanceOf(session: SessionCore): Pick<CurrentParkingSession, GuidanceField> {
  const { beaconMajor, exitBeaconFallback, levelPlan, lotMap, entryAisleCode, question } = asRecord(session);
  return {
    beaconMajor: parseBeaconMajor(beaconMajor),
    exitBeaconFallback: exitBeaconFallback === true,
    levelPlan: parseLevelPlan(levelPlan),
    lotMap: parseLotMap(lotMap),
    entryAisleCode: typeof entryAisleCode === 'string' ? entryAisleCode : null,
    question: parseParkedQuestion(question),
  };
}

function isSessionCore(candidate: unknown): candidate is SessionCore {
  if (typeof candidate !== 'object' || candidate === null) {
    return false;
  }
  const { sessionId, state, lotName, spot, enteredAt, elapsedMinutes, amountCents, dailyCapCents } = candidate as Record<string, unknown>;
  return (
    typeof sessionId === 'string' &&
    ACTIVE_STATES.includes(state) &&
    typeof lotName === 'string' &&
    isSpot(spot) &&
    isInstant(enteredAt) &&
    [elapsedMinutes, amountCents, dailyCapCents].every(isNonNegativeInteger)
  );
}
