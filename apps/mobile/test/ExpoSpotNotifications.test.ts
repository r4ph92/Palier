import * as Notifications from 'expo-notifications';
import { ExpoSpotNotifications } from '../src/notifications/ExpoSpotNotifications';

jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  scheduleNotificationAsync: jest.fn(async () => 'notification-1'),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
}));

const mocked = jest.mocked(Notifications);
const TAP = Notifications.DEFAULT_ACTION_IDENTIFIER;

function responseTo(data: Record<string, unknown>, actionIdentifier = TAP): Notifications.NotificationResponse {
  return { actionIdentifier, notification: { request: { content: { data } } } } as unknown as Notifications.NotificationResponse;
}

function capturedTapListener(): (response: Notifications.NotificationResponse) => void {
  const listener = mocked.addNotificationResponseReceivedListener.mock.calls[0]?.[0];
  if (listener === undefined) {
    throw new Error('no listener registered');
  }
  return listener;
}

describe('the local notification behind the presumed spot (story #25)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('asks iOS once, while the driver has not answered yet', async () => {
    mocked.getPermissionsAsync.mockResolvedValue({ status: 'undetermined', canAskAgain: true } as Notifications.NotificationPermissionsStatus);

    await new ExpoSpotNotifications().askBeforeFirstScan();

    expect(mocked.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it.each(['granted', 'denied'])('asks nothing again once the driver answered %s', async (status) => {
    mocked.getPermissionsAsync.mockResolvedValue({ status, canAskAgain: status === 'granted' } as Notifications.NotificationPermissionsStatus);

    await new ExpoSpotNotifications().askBeforeFirstScan();

    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('shows the text at once, with the session kept for the tap, and no push token', async () => {
    await new ExpoSpotNotifications().showPresumedSpot({ sessionId: 'session-1', text: 'Garé en A-1' });

    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith({
      content: { body: 'Garé en A-1', data: { kind: 'presumedSpot', sessionId: 'session-1' } },
      trigger: null,
    });
  });

  it('calls back with the session of a tapped presumed spot notification', () => {
    const opened = jest.fn();
    new ExpoSpotNotifications().onPresumedSpotOpened(opened);

    capturedTapListener()(responseTo({ kind: 'presumedSpot', sessionId: 'session-1' }));

    expect(opened).toHaveBeenCalledWith('session-1');
  });

  it.each([
    ['another kind of notification', responseTo({ kind: 'other', sessionId: 'session-1' })],
    ['a notification without session', responseTo({ kind: 'presumedSpot' })],
    ['a dismissed notification', responseTo({ kind: 'presumedSpot', sessionId: 'session-1' }, 'com.apple.UNNotificationDismissActionIdentifier')],
  ])('ignores %s', (_case, response) => {
    const opened = jest.fn();
    new ExpoSpotNotifications().onPresumedSpotOpened(opened);

    capturedTapListener()(response);

    expect(opened).not.toHaveBeenCalled();
  });

  it('opens the session of the notification that launched the app, once', () => {
    mocked.getLastNotificationResponse.mockReturnValueOnce(responseTo({ kind: 'presumedSpot', sessionId: 'session-1' }));
    const opened = jest.fn();

    new ExpoSpotNotifications().onPresumedSpotOpened(opened);

    expect(opened).toHaveBeenCalledWith('session-1');
    expect(mocked.clearLastNotificationResponse).toHaveBeenCalledTimes(1);
  });

  it('stops listening when unsubscribed', () => {
    const unsubscribe = new ExpoSpotNotifications().onPresumedSpotOpened(jest.fn());

    unsubscribe();

    expect(mocked.addNotificationResponseReceivedListener.mock.results[0]?.value.remove).toHaveBeenCalledTimes(1);
  });
});
