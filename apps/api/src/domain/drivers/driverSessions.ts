import type { Driver } from './Driver.ts';
import type { DriverRepository } from './DriverRepository.ts';
import type { SessionTokenRepository } from '../sessions/SessionTokenRepository.ts';
import { authenticateSessionToken, openSession, revokeSession, signInUser, type SessionAccess, type SignedInUser } from '../sessions/sessionTokens.ts';

export interface DriverAccess {
  readonly drivers: DriverRepository;
  readonly sessions: SessionTokenRepository;
}

export interface SignedInDriver {
  readonly token: string;
  readonly driver: Driver;
}

export async function signInDriver(access: SessionAccess, driverId: string): Promise<SignedInDriver | null> {
  return signedInDriverOf(await signInUser(access, driverId, 'APP'));
}

// The test sign-in keeps every other session of the persona open: a tester's burst never signs the simulator out.
export async function signInTestDriver(access: SessionAccess, driverId: string): Promise<SignedInDriver | null> {
  return signedInDriverOf(await openSession(access, driverId, 'APP'));
}

function signedInDriverOf(signedIn: SignedInUser | null): SignedInDriver | null {
  return signedIn === null ? null : { token: signedIn.token, driver: signedIn.user };
}

export function authenticateDriver(sessions: SessionTokenRepository, token: string): Promise<Driver | null> {
  return authenticateSessionToken(sessions, token, 'APP');
}

export function signOutDriver(sessions: SessionTokenRepository, token: string): Promise<void> {
  return revokeSession(sessions, token, 'APP');
}
