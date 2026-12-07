import { useEffect, useRef, useState } from 'react';
import type { SpotNotifications } from '../notifications/SpotNotifications';
import type { CorrectionRequest } from './CorrectSpot';

// Held above the tabs, so a tap reaches the session whichever tab was open; onTap brings the session tab forward.
export function useNotificationCorrection(notifications: SpotNotifications, onTap: () => void): CorrectionRequest | null {
  const [request, setRequest] = useState<CorrectionRequest | null>(null);
  const latestOnTap = useRef(onTap);
  useEffect(() => {
    latestOnTap.current = onTap;
  });
  useEffect(
    () =>
      notifications.onPresumedSpotOpened((sessionId) => {
        setRequest({ sessionId, onOpened: () => setRequest(null) });
        latestOnTap.current();
      }),
    [notifications],
  );
  return request;
}
