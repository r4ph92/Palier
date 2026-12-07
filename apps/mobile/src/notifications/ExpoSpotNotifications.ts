import * as Notifications from 'expo-notifications';
import type { PresumedSpotNotice, SpotNotifications } from './SpotNotifications';

const PRESUMED_SPOT_KIND = 'presumedSpot';

export class ExpoSpotNotifications implements SpotNotifications {
  async askBeforeFirstScan(): Promise<void> {
    const { status, canAskAgain } = await Notifications.getPermissionsAsync();
    if (status !== 'undetermined' || !canAskAgain) {
      return;
    }
    await Notifications.requestPermissionsAsync();
  }

  async showPresumedSpot({ sessionId, text }: PresumedSpotNotice): Promise<void> {
    await Notifications.scheduleNotificationAsync({
      content: { body: text, data: { kind: PRESUMED_SPOT_KIND, sessionId } },
      trigger: null,
    });
  }

  onPresumedSpotOpened(listener: (sessionId: string) => void): () => void {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => openSession(response, listener));
    const launching = Notifications.getLastNotificationResponse();
    if (launching !== null) {
      Notifications.clearLastNotificationResponse();
      openSession(launching, listener);
    }
    return () => subscription.remove();
  }
}

function openSession(response: Notifications.NotificationResponse, listener: (sessionId: string) => void): void {
  const sessionId = presumedSpotSessionOf(response);
  if (sessionId !== null) {
    listener(sessionId);
  }
}

function presumedSpotSessionOf(response: Notifications.NotificationResponse): string | null {
  if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
    return null;
  }
  const { kind, sessionId } = response.notification.request.content.data ?? {};
  return kind === PRESUMED_SPOT_KIND && typeof sessionId === 'string' ? sessionId : null;
}
