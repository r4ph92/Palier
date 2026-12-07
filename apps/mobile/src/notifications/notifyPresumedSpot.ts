import type { CurrentParkingSession } from '@palier/shared-types';
import { AppState } from 'react-native';
import { i18n } from '../i18n/i18n';
import type { SpotNotifications } from './SpotNotifications';

// On screen, « Garé en A-1 » already says it: the lock screen only needs it while the app is away (decision 056).
export function notifyPresumedSpot(notifications: SpotNotifications, session: CurrentParkingSession, appState: typeof AppState.currentState = AppState.currentState): void {
  if (appState === 'active') {
    return;
  }
  const text = i18n.t('session.whereParked.presumedNotification', { number: session.spot.number });
  notifications.showPresumedSpot({ sessionId: session.sessionId, text }).catch((error: unknown) => {
    console.error('Showing the presumed spot notification failed', error);
  });
}
