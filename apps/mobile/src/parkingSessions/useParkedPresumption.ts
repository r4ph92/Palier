import type { CurrentParkingSession } from '@palier/shared-types';
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { ParkingSessionClient } from '../api/ParkingSessionClient';
import type { SpotNotifications } from '../notifications/SpotNotifications';
import type { AisleFollower } from '../positioning/AisleFollower';
import type { PositioningCore } from '../positioning/PositioningCore';
import type { ParkedSignalQueue } from './ParkedSignalQueue';
import { WalkAwayWatch, type LatestSession } from './WalkAwayWatch';

export interface ParkedPresumptionTools {
  readonly positioning: PositioningCore;
  readonly client: ParkingSessionClient;
  readonly aisles: AisleFollower;
  readonly queue: ParkedSignalQueue;
  readonly notifications: SpotNotifications;
}

// The walk alone presumes the spot taken (Q36); only a walk in another aisle has Palier ask where the car is.
// Returns what « Oui » to « Êtes-vous bien en A-8 ? » calls: the same signal as a walk, sent by the same watch.
export function useParkedPresumption(tools: ParkedPresumptionTools, session: CurrentParkingSession | null, refresh: () => void): () => void {
  const latest = useRef<LatestSession>({ session, refresh });
  useEffect(() => {
    latest.current = { session, refresh };
  });
  const watch = useRef<WalkAwayWatch | null>(null);
  const sessionId = session?.sessionId ?? null;
  const { positioning, client, aisles, queue, notifications } = tools;
  useEffect(() => {
    if (sessionId === null) return undefined;
    const started = startWatch({ positioning, client, aisles, queue, notifications }, sessionId, latest);
    watch.current = started.watch;
    return () => {
      started.stop();
      watch.current = null;
    };
  }, [positioning, client, aisles, queue, notifications, sessionId]);
  return useCallback(() => void watch.current?.confirmParked(Date.now()), []);
}

function startWatch(tools: ParkedPresumptionTools, sessionId: string, latest: RefObject<LatestSession>): { readonly watch: WalkAwayWatch; readonly stop: () => void } {
  const watch = new WalkAwayWatch({ ...tools, sessionId, latest: () => latest.current, connectivity: tools.positioning.connectivity });
  const unsubscribe = tools.positioning.subscribe(watch.listener);
  return {
    watch,
    stop: () => {
      watch.stop();
      unsubscribe();
    },
  };
}
