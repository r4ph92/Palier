import { useState, type ReactNode } from 'react';
import type { CurrentParkingSession } from '@palier/shared-types';
import type { AisleFollower } from '../positioning/AisleFollower';
import type { PositioningCore } from '../positioning/PositioningCore';
import { isWalkedAwayState } from '@palier/shared-types/entries';
import { useAisleMonitoring } from '../positioning/useAisleMonitoring';
import { useCurrentAisle } from '../positioning/useCurrentAisle';
import { ParkingGuidance } from './ParkingGuidance';

export interface ParkingGuidanceTools {
  readonly positioning: PositioningCore;
  readonly aisles: AisleFollower;
  // Sends the parked signal, as a walk away from the car would.
  readonly confirmParked: () => void;
}

// Runs above the tabs: beacons are monitored and the last aisle kept while the driver looks at another tab.
// Once the driver walked away the guidance is gone: « Rendez-vous allée A » would contradict « Garé en A-1 » or the question.
// The arrival question is answered once per session, here too, so a tab switch does not ask it again.
export function useParkingGuidance({ positioning, aisles, confirmParked }: ParkingGuidanceTools, session: CurrentParkingSession | null): ReactNode {
  useAisleMonitoring(positioning, session);
  const currentAisle = useCurrentAisle(aisles, session?.sessionId ?? null);
  const [answeredFor, setAnsweredFor] = useState<string | null>(null);
  if (session === null || isWalkedAwayState(session.state)) {
    return null;
  }
  const arrival = answeredFor === session.sessionId ? null : {
    onYes: () => {
      setAnsweredFor(session.sessionId);
      confirmParked();
    },
    onNo: () => setAnsweredFor(session.sessionId),
  };
  return <ParkingGuidance session={session} currentAisle={currentAisle} arrival={arrival} />;
}
