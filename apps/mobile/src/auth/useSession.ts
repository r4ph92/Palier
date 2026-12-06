import type { CurrentDriver } from '@palier/shared-types';
import { PRIVACY_NOTICE_VERSION } from '@palier/shared-types/privacy';
import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { PalierUnauthorizedError, type AuthClient } from '../api/AuthClient';
import { PalierUnreachableError } from '../api/LotsClient';
import type { TokenStore } from './TokenStore';

export type SessionState =
  | { readonly status: 'restoring' }
  | { readonly status: 'unreachable' }
  | { readonly status: 'signedOut' }
  | { readonly status: 'signedIn'; readonly token: string; readonly driver: CurrentDriver };

export interface SessionController {
  readonly state: SessionState;
  signInWithToken(token: string, restored?: boolean): Promise<void>;
  acceptNotice(): Promise<void>;
  saveName(firstName: string, lastName: string): Promise<void>;
  signOut(): Promise<void>;
  expire(): void;
  retry(): void;
  refreshDriver(token: string): void;
}

const SIGNED_OUT: SessionState = { status: 'signedOut' };

export function useSession(authClient: AuthClient, tokenStore: TokenStore): SessionController {
  const [state, setState, retry] = useRestoredSession(authClient, tokenStore);
  const signInWithToken = useSignIn(authClient, tokenStore, setState);
  const expire = useCallback(() => {
    setState(SIGNED_OUT);
    void tokenStore.clear();
  }, [tokenStore, setState]);
  const signOut = useCallback(async () => {
    if (state.status === 'signedIn') {
      // Best effort: the driver is signed out on the device even if the API cannot be reached.
      await authClient.signOut(state.token).catch(() => undefined);
    }
    expire();
  }, [authClient, state, expire]);
  const acceptNotice = useAcceptNotice({ authClient, state, setState, expire });
  const saveName = useSaveName({ authClient, state, setState, expire });
  const refreshDriver = useRefreshDriver(authClient, setState);
  return { state, signInWithToken, acceptNotice, saveName, signOut, expire, retry, refreshDriver };
}

interface AcceptNoticeDependencies {
  readonly authClient: AuthClient;
  readonly state: SessionState;
  readonly setState: Dispatch<SetStateAction<SessionState>>;
  readonly expire: () => void;
}

function useAcceptNotice({ authClient, state, setState, expire }: AcceptNoticeDependencies) {
  return useCallback(async () => {
    if (state.status !== 'signedIn') {
      return;
    }
    if (await acceptedOrRefused(authClient, state.token)) {
      const driver = await authClient.fetchMe(state.token);
      setState({ ...state, driver });
    } else {
      expire();
    }
  }, [authClient, state, setState, expire]);
}

function useSaveName({ authClient, state, setState, expire }: AcceptNoticeDependencies) {
  return useCallback(
    async (firstName: string, lastName: string) => {
      if (state.status !== 'signedIn') {
        return;
      }
      try {
        await authClient.saveName(state.token, firstName, lastName);
      } catch (error) {
        if (error instanceof PalierUnauthorizedError) {
          expire();
          return;
        }
        throw error;
      }
      // The API keeps the name as sent (trimmed, 50 characters at most, as the screen allows), so no read is needed.
      setState({ ...state, driver: { ...state.driver, firstName } });
    },
    [authClient, state, setState, expire],
  );
}

// A token revoked while the notice was open ends the session, as it does at launch.
async function acceptedOrRefused(authClient: AuthClient, token: string): Promise<boolean> {
  try {
    await authClient.acceptNotice(token, PRIVACY_NOTICE_VERSION);
    return true;
  } catch (error) {
    if (error instanceof PalierUnauthorizedError) {
      return false;
    }
    throw error;
  }
}

// Re-reads the driver record, so a privacy notice the API now requires is shown; a failed read leaves the screen as it is.
function useRefreshDriver(authClient: AuthClient, setState: Dispatch<SetStateAction<SessionState>>) {
  return useCallback(
    (token: string) => {
      authClient
        .fetchMe(token)
        .then((driver) =>
          setState((current) => (current.status === 'signedIn' && current.token === token ? { ...current, driver } : current)),
        )
        .catch(() => undefined);
    },
    [authClient, setState],
  );
}

function useSignIn(authClient: AuthClient, tokenStore: TokenStore, setState: Dispatch<SetStateAction<SessionState>>) {
  return useCallback(
    async (token: string, restored = false) => {
      const driver = await authClient.fetchMe(token);
      if (!restored) await tokenStore.save(token);
      setState({ status: 'signedIn', token, driver });
    },
    [authClient, tokenStore, setState],
  );
}

function useRestoredSession(authClient: AuthClient, tokenStore: TokenStore) {
  const [state, setState] = useState<SessionState>({ status: 'restoring' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let isLatestAttempt = true;
    restoreSession(authClient, tokenStore).then((restored) => isLatestAttempt && setState(restored), rethrowDuringRender(setState));
    return () => {
      isLatestAttempt = false;
    };
  }, [authClient, tokenStore, attempt]);
  const retry = useCallback(() => {
    setState({ status: 'restoring' });
    setAttempt((previous) => previous + 1);
  }, []);
  return [state, setState, retry] as const;
}

// An error rejected in an async callback bypasses error boundaries; throwing from a state updater re-raises it during render.
function rethrowDuringRender(setState: Dispatch<SetStateAction<SessionState>>) {
  return (error: unknown) =>
    setState(() => {
      throw error;
    });
}

async function restoreSession(authClient: AuthClient, tokenStore: TokenStore): Promise<SessionState> {
  const token = await tokenStore.read();
  if (token === null) {
    return SIGNED_OUT;
  }
  try {
    return { status: 'signedIn', token, driver: await authClient.fetchMe(token) };
  } catch (error) {
    return sessionAfterFailedRestore(error, tokenStore);
  }
}

async function sessionAfterFailedRestore(error: unknown, tokenStore: TokenStore): Promise<SessionState> {
  if (error instanceof PalierUnauthorizedError) {
    await tokenStore.clear();
    return SIGNED_OUT;
  }
  if (error instanceof PalierUnreachableError) {
    return { status: 'unreachable' };
  }
  throw error;
}
