import { render, screen, userEvent } from '@testing-library/react-native';
import { PalierUnauthorizedError } from '../src/api/AuthClient';
import { BiometricUnlock } from '../src/auth/BiometricUnlock';
import { biometricSession, secureTokenStore } from '../src/auth/TokenStore';
import { i18n } from '../src/i18n/i18n';

jest.mock('../src/auth/TokenStore', () => ({
  biometricSession: { available: jest.fn(), unlock: jest.fn() },
  secureTokenStore: { clear: jest.fn(async () => undefined) },
}));

const available = jest.mocked(biometricSession.available);
const unlock = jest.mocked(biometricSession.unlock);

async function pressUnlock() {
  await userEvent.press(await screen.findByRole('button', { name: i18n.t('arrival.unlock') }));
}

describe('biometric unlock on the sign-in screen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows nothing when no session was saved behind biometrics', async () => {
    available.mockResolvedValue(false);
    await render(<BiometricUnlock onSignedIn={jest.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('restores the saved session without saving it again', async () => {
    available.mockResolvedValue(true);
    unlock.mockResolvedValue('saved-token');
    const onSignedIn = jest.fn(async () => undefined);
    await render(<BiometricUnlock onSignedIn={onSignedIn} />);
    await pressUnlock();
    expect(onSignedIn).toHaveBeenCalledWith('saved-token', true);
  });

  it('says nothing when the person dismisses the Face ID prompt', async () => {
    available.mockResolvedValue(true);
    unlock.mockRejectedValue(new Error('User canceled the operation.'));
    await render(<BiometricUnlock onSignedIn={jest.fn()} />);
    await pressUnlock();
    expect(screen.queryByText(i18n.t('signIn.failed'))).toBeNull();
  });

  it('forgets a revoked session and hides the button', async () => {
    available.mockResolvedValue(true);
    unlock.mockResolvedValue('revoked-token');
    await render(<BiometricUnlock onSignedIn={jest.fn(async () => Promise.reject(new PalierUnauthorizedError()))} />);
    await pressUnlock();
    expect(secureTokenStore.clear).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: i18n.t('arrival.unlock') })).toBeNull();
  });
});
