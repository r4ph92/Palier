import * as SecureStore from 'expo-secure-store';
import { biometricSession, secureTokenStore } from '../src/auth/TokenStore';

jest.mock('expo-secure-store', () => ({
  canUseBiometricAuthentication: jest.fn(),
  getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn(),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
}));

beforeEach(() => jest.clearAllMocks());

it('starts signed out and reads a protected session only when the driver requests unlock', async () => {
  jest.mocked(SecureStore.canUseBiometricAuthentication).mockReturnValue(true);
  jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce('yes').mockResolvedValueOnce('token');
  expect(await secureTokenStore.read()).toBeNull();
  expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
  expect(await biometricSession.available()).toBe(true);
  expect(await biometricSession.unlock()).toBe('token');
  expect(SecureStore.getItemAsync).toHaveBeenLastCalledWith('palier.protectedSession', expect.objectContaining({ requireAuthentication: true }));
});

it('protects saved credentials and clears the unlock option on sign-out', async () => {
  jest.mocked(SecureStore.canUseBiometricAuthentication).mockReturnValue(true);
  await secureTokenStore.save('token');
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('palier.protectedSession', 'token', expect.objectContaining({ requireAuthentication: true }));
  await secureTokenStore.clear();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('palier.hasProtectedSession');
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('palier.protectedSession', expect.anything());
});
