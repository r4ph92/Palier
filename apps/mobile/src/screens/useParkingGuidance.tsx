import { useState, type ReactNode } from 'react';
import type { CurrentParkingSession, PlanAisle } from '@palier/shared-types';
import type { AisleFollower } from '../positioning/AisleFollower';
import type { PositioningCore } from '../positioning/PositioningCore';
import { isWalkedAwayState } from '@palier/shared-types/entries';
import { useAisleMonitoring } from '../positioning/useAisleMonitoring';
import { useCurrentAisle } from '../positioning/useCurrentAisle';
import { entryAisleOf } from '../parkingSessions/parkingGuidance';
import { ArrivalQuestion } from './ArrivalQuestion';
import { EntryGuidanceSheet } from './EntryGuidanceSheet';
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
  // Shown over every tab: the entry guidance sheet, or the arrival question alone.
  readonly overlay: ReactNode;
}

interface EntryGuidance {
  readonly isOpen: boolean;
  readonly close: () => void;
}

// Runs above the tabs: beacons are monitored and the last aisle kept while the driver looks at another tab.
// Once the driver walked away the guidance is gone: « Rendez-vous allée A » would contradict « Garé en A-1 » or the question.
// barrierOpenedFor is the session whose barrier opened in this run of the app: only that entry opens the guidance sheet.
export function useParkingGuidance(
  { positioning, aisles, confirmParked }: ParkingGuidanceTools,
  session: CurrentParkingSession | null,
  barrierOpenedFor: string | null,
): ParkingGuidanceNodes {
  useAisleMonitoring(positioning, session);
  const currentAisle = useCurrentAisle(aisles, session?.sessionId ?? null);
  const arrivalQuestion = useArrivalQuestion(session, currentAisle, confirmParked);
  const entryGuidance = useEntryGuidance(session, barrierOpenedFor);
  if (session === null || isWalkedAwayState(session.state)) {
    return { guidance: null, overlay: null };
  }
  if (!entryGuidance.isOpen) {
    return { guidance: <ParkingGuidance session={session} currentAisle={currentAisle} />, overlay: arrivalQuestion };
  }
  // The guidance shows in the sheet only, so VoiceOver announces the sentence once. The entry aisle never asks the arrival question: only a beacon does.
  const startingAisle = currentAisle ?? entryAisleOf(session);
  const sheet = <EntryGuidanceSheet session={session} currentAisle={startingAisle} onClose={entryGuidance.close}>{arrivalQuestion}</EntryGuidanceSheet>;
  return { guidance: null, overlay: sheet };
}

// The scan clears the followed entry when the driver leaves its result, so the session the barrier opened for is kept here.
function useEntryGuidance(session: CurrentParkingSession | null, barrierOpenedFor: string | null): EntryGuidance {
  const [enteredSessionId, setEnteredSessionId] = useState<string | null>(null);
  const [closedFor, setClosedFor] = useState<string | null>(null);
  if (barrierOpenedFor !== null && barrierOpenedFor !== enteredSessionId) {
    setEnteredSessionId(barrierOpenedFor);
  }
  const sessionId = session?.sessionId ?? null;
  const isOpen = sessionId !== null && sessionId === (barrierOpenedFor ?? enteredSessionId) && sessionId !== closedFor;
  return { isOpen, close: () => setClosedFor(sessionId) };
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
