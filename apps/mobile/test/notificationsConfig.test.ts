import appConfig from '../app.config';

describe('the notifications plugin (story #25)', () => {
  it('adds expo-notifications without remote notifications, so no APNs entitlement is asked', () => {
    expect(appConfig.plugins).toContainEqual(['expo-notifications', { enableRemoteNotifications: false }]);
  });
});
