import * as SecureStore from 'expo-secure-store';

const SESSION_TOKEN_KEY = 'palier.sessionToken';

export interface TokenStore {
  read(): Promise<string | null>;
  save(token: string): Promise<void>;
  clear(): Promise<void>;
}

const protectedKey = 'palier.protectedSession';
const hasSession = 'palier.hasProtectedSession';
const protectedOptions = { requireAuthentication: true, keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const biometricSession = {
  available: async () => SecureStore.canUseBiometricAuthentication() && (await SecureStore.getItemAsync(hasSession)) === 'yes',
  unlock: () => SecureStore.getItemAsync(protectedKey, protectedOptions),
};

export const secureTokenStore: TokenStore = {
  // Every cold launch starts on the login screen. Legacy tokens are discarded on upgrade.
  read: async () => { await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY); return null; },
  save: async (token) => {
    if (!SecureStore.canUseBiometricAuthentication()) return;
    await SecureStore.setItemAsync(protectedKey, token, protectedOptions);
    await SecureStore.setItemAsync(hasSession, 'yes');
  },
  clear: async () => {
    await SecureStore.deleteItemAsync(hasSession);
    await SecureStore.deleteItemAsync(protectedKey, protectedOptions);
  },
};
