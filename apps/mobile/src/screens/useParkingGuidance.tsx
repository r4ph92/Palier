import { useState, type ReactNode } from 'react';
import type { CurrentParkingSession, PlanAisle } from '@palier/shared-types';
import type { AisleFollower } from '../positioning/AisleFollower';
import type { PositioningCore } from '../positioning/PositioningCore';
import { isWalkedAwayState } from '@palier/shared-types/entries';
import { useAisleMonitoring } from '../positioning/useAisleMonitoring';
import { useCurrentAisle } from '../positioning/useCurrentAisle';
import { ArrivalQuestion } from './ArrivalQuestion';
import { ParkingGuidance } from './ParkingGuidance';

export interface ParkingGuidanceTools {
  readonly positioning: PositioningCore;
  readonly aisles: AisleFollower;
  // Sends the parked signal, as a walk away from the car would.
  readonly confirmParked: () => void;
}

export interface ParkingGuidanceNodes {
  // Shown inside the Session screen.
  readonly guidance: ReactNode;
  // Shown over every tab.
  readonly arrivalQuestion: ReactNode;
}

// Runs above the tabs: beacons are monitored and the last aisle kept while the driver looks at another tab.
// Once the driver walked away the guidance is gone: « Rendez-vous allée A » would contradict « Garé en A-1 » or the question.
export function useParkingGuidance({ positioning, aisles, confirmParked }: ParkingGuidanceTools, session: CurrentParkingSession | null): ParkingGuidanceNodes {
  useAisleMonitoring(positioning, session);
  const currentAisle = useCurrentAisle(aisles, session?.sessionId ?? null);
  const arrivalQuestion = useArrivalQuestion(session, currentAisle, confirmParked);
  if (session === null || isWalkedAwayState(session.state)) {
    return { guidance: null, arrivalQuestion: null };
  }
  return { guidance: <ParkingGuidance session={session} currentAisle={currentAisle} />, arrivalQuestion };
}

// Asked once a beacon places the driver in the assigned aisle, then kept until answered, even after she leaves it (real test, 8 December).
// Answered once per session, here above the tabs, so a tab switch does not ask it again.
function useArrivalQuestion(session: CurrentParkingSession | null, currentAisle: PlanAisle | null, confirmParked: () => void): ReactNode {
  const [askedFor, setAskedFor] = useState<string | null>(null);
  const [answeredFor, setAnsweredFor] = useState<string | null>(null);
  if (session === null || !isAskable(session)) {
    return null;
  }
  if (askedFor !== session.sessionId && currentAisle?.code === session.spot.aisleCode) {
    setAskedFor(session.sessionId);
  }
  if (askedFor !== session.sessionId || answeredFor === session.sessionId) {
    return null;
  }
  const answer = () => setAnsweredFor(session.sessionId);
  return <ArrivalQuestion spot={session.spot} answers={{ onYes: () => { answer(); confirmParked(); }, onNo: answer }} />;
}

// Palier refuses the parked signal before the loop confirmed the entry, so the question waits for it (decision 019).
function isAskable(session: CurrentParkingSession): boolean {
  return session.state === 'ENTRY_CONFIRMED';
}
