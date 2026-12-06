import { AccessibilityInfo } from 'react-native';
import { render, screen, userEvent } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { applyLanguage, type SupportedLanguage } from '../src/i18n/i18n';
import { SignInScreen } from '../src/screens/SignInScreen';
import type { TestSignIn } from '../src/testSignIn/TestSignIn';
import { FakeAuthClient, FakeTestSignInClient, julie } from './fakeAuth';
import { fakeTestSignIn } from './fakeTestSignIn';

const SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
};

interface RenderOptions {
  readonly testSignIn?: TestSignIn | null;
  readonly language?: SupportedLanguage;
  readonly onSignedIn?: (token: string) => Promise<void>;
}

function newTestSignInClient() {
  return new FakeTestSignInClient(new FakeAuthClient());
}

async function renderSignInScreen(options: RenderOptions = {}) {
  applyLanguage(options.language ?? 'fr');
  const testSignIn = options.testSignIn === undefined ? fakeTestSignIn(newTestSignInClient()) : options.testSignIn;
  return render(
    <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
      <SignInScreen
        testSignIn={testSignIn}
        onSignedIn={options.onSignedIn ?? (() => Promise.resolve())}
        onContinueWith={() => Promise.resolve()}
      />
    </SafeAreaProvider>,
  );
}

describe('SignInScreen with test sign-in enabled', () => {
  it('lists the seeded drivers once "Connexion de test" is opened', async () => {
    await renderSignInScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Connexion de test' }));

    expect(await screen.findByRole('button', { name: 'Julie Tremblay' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Marc Gagnon' })).toBeOnTheScreen();
  });

  it('signs in as the driver who is picked', async () => {
    const onSignedIn = jest.fn(() => Promise.resolve());
    await renderSignInScreen({ onSignedIn });
    const user = userEvent.setup();

    await user.press(screen.getByRole('button', { name: 'Connexion de test' }));
    await user.press(await screen.findByRole('button', { name: 'Julie Tremblay' }));

    expect(onSignedIn).toHaveBeenCalledWith(`${julie.id}-token`);
  });

  it('offers to try again when the drivers cannot be loaded', async () => {
    const client = newTestSignInClient();
    client.driversListIsReachable = false;
    await renderSignInScreen({ testSignIn: fakeTestSignIn(client) });
    const user = userEvent.setup();

    await user.press(screen.getByRole('button', { name: 'Connexion de test' }));
    expect(await screen.findByText('Impossible de joindre Palier.')).toBeOnTheScreen();

    client.driversListIsReachable = true;
    await user.press(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('button', { name: 'Julie Tremblay' })).toBeOnTheScreen();
  });

  it('says a driver removed by a reseed no longer exists, and lists the drivers again', async () => {
    const client = newTestSignInClient();
    client.driverIsGone = true;
    const listDrivers = jest.spyOn(client, 'listTestDrivers');
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const onSignedIn = jest.fn(() => Promise.resolve());
    await renderSignInScreen({ testSignIn: fakeTestSignIn(client), onSignedIn });
    const user = userEvent.setup();

    await user.press(screen.getByRole('button', { name: 'Connexion de test' }));
    await user.press(await screen.findByRole('button', { name: 'Julie Tremblay' }));

    expect(await screen.findByText('Ce conducteur n’existe plus.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Marc Gagnon' })).toBeOnTheScreen();
    expect(screen.queryByText('Impossible de joindre Palier.')).not.toBeOnTheScreen();
    expect(onSignedIn).not.toHaveBeenCalled();
    expect(listDrivers).toHaveBeenCalledTimes(2);
    expect(announce).toHaveBeenCalledWith('Ce conducteur n’existe plus.');
    announce.mockRestore();
  });

  it('caps the "Connexion de test" heading at the title size for large text', async () => {
    await renderSignInScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Connexion de test' }));

    expect(await screen.findByRole('header', { name: 'Connexion de test' })).toHaveProp('maxFontSizeMultiplier', 1.4);
  });

  it('reads "Test sign-in" on an English device', async () => {
    await renderSignInScreen({ language: 'en' });

    expect(screen.getByRole('button', { name: 'Test sign-in' })).toBeOnTheScreen();
    expect(screen.getByText('Sign in')).toBeOnTheScreen();
  });
});

describe('SignInScreen in a production build', () => {
  it('shows no test sign-in', async () => {
    await renderSignInScreen({ testSignIn: null });

    expect(screen.getByText('Connexion')).toBeOnTheScreen();
    expect(screen.queryByText('Connexion de test')).not.toBeOnTheScreen();
  });
});
