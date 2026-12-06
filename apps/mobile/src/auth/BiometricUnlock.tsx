import { useEffect, useState } from 'react';
import { PalierUnauthorizedError } from '../api/AuthClient';
import { FieldError } from '../components/FieldError';
import { PrimaryButton } from '../components/PrimaryButton';
import { i18n } from '../i18n/i18n';
import { useSingleFlight } from '../useSingleFlight';
import { biometricSession, secureTokenStore } from './TokenStore';

type RestoreSession = (token: string, restored: boolean) => Promise<void>;

interface BiometricUnlockProps {
  readonly onSignedIn: RestoreSession;
}

// Shown only once a session was saved behind Face ID or Touch ID on this device.
export function BiometricUnlock({ onSignedIn }: BiometricUnlockProps) {
  const { canUnlock, failed, isUnlocking, unlock } = useBiometricUnlock(onSignedIn);
  if (!canUnlock) {
    return null;
  }
  return (
    <>
      <PrimaryButton label={i18n.t('arrival.unlock')} busy={isUnlocking} busyLabel={i18n.t('signIn.busy')} onPress={unlock} />
      {failed ? <FieldError message={i18n.t('signIn.failed')} /> : null}
    </>
  );
}

function useBiometricUnlock(onSignedIn: RestoreSession) {
  const [canUnlock, setCanUnlock] = useState(false);
  const [failed, setFailed] = useState(false);
  const { runningKey, run } = useSingleFlight<'unlock'>();
  useEffect(() => {
    void biometricSession.available().then(setCanUnlock).catch(() => setCanUnlock(false));
  }, []);
  const unlock = () =>
    run('unlock', async () => {
      setFailed(false);
      try {
        await restoreWithBiometrics(onSignedIn);
      } catch (error) {
        await settleFailedUnlock(error, setCanUnlock, setFailed);
      }
    });
  return { canUnlock, failed, isUnlocking: runningKey !== null, unlock };
}

async function restoreWithBiometrics(onSignedIn: RestoreSession): Promise<void> {
  const token = await biometricSession.unlock();
  if (token === null) {
    throw new Error('No saved session');
  }
  await onSignedIn(token, true);
}

// The keychain reports a dismissed Face ID prompt only through its message, so that is what is matched.
function isCancelled(error: unknown): boolean {
  return error instanceof Error && error.message.includes('canceled');
}

async function settleFailedUnlock(error: unknown, setCanUnlock: (canUnlock: boolean) => void, setFailed: (failed: boolean) => void) {
  if (error instanceof PalierUnauthorizedError) {
    setCanUnlock(false);
    await secureTokenStore.clear();
  }
  setFailed(!isCancelled(error));
}
