import type { EntrySessionState } from '@palier/shared-types';
import { configureServer } from './configureServer.ts';
import { acceptNoticeAs, amelie, authorizationFor, julie, marc } from './fakeDriverRepository.ts';
import { electricWithPermitNeeds } from './fakeVehicleRepository.ts';
import type { StoredAnsweringSession, StoredSpot } from './fakes/fakeParkedAnswers.ts';

export const AMELIE_SESSION_ID = '00000000-0000-4000-8000-000000000952';

export const UNKNOWN_SPOT_BODY = { statusCode: 409, error: 'UNKNOWN_SPOT', message: 'No spot has this number in this parking lot.' };
export const SPOT_NOT_SUITABLE_BODY = { statusCode: 409, error: 'SPOT_NOT_SUITABLE', message: 'This spot does not suit your vehicle.' };
export const SPOT_TAKEN_BODY = { statusCode: 409, error: 'SPOT_TAKEN', message: 'This spot is already assigned.' };

// Julie's session on her assigned A-1, not answered yet.
export function julieSessionIn(state: EntrySessionState): StoredAnsweringSession {
  return { driverId: julie.id, assignedSpotNumber: 'A-1', state, confirmedSpotNumber: null, answeredAt: null };
}

// Amélie's session, electric vehicle with a permit, on the assigned spot of her choice.
export function amelieSessionIn(state: EntrySessionState, assignedSpotNumber: string): StoredAnsweringSession {
  return { driverId: amelie.id, assignedSpotNumber, needs: electricWithPermitNeeds, state, confirmedSpotNumber: null, answeredAt: null };
}

// Parking Démo with the session under the given id and the spots the case needs; Julie, Marc and Amélie are drivers, and only the session's driver and Marc accepted the notice.
export async function withAnsweringSession(sessionId: string, session: StoredAnsweringSession, spots: Readonly<Record<string, StoredSpot>>) {
  const owner = session.driverId === amelie.id ? amelie : julie;
  const configured = configureServer({ drivers: [julie, marc, amelie] });
  const { server, parkedAnswers, driverRepository } = configured;
  parkedAnswers.add(sessionId, session);
  Object.entries(spots).forEach(([number, spot]) => parkedAnswers.setSpot(number, spot));
  await acceptNoticeAs(driverRepository, owner);
  await acceptNoticeAs(driverRepository, marc);
  const ownerHeaders = await authorizationFor(driverRepository, owner);
  const answer = (spotNumber: unknown, headers: Record<string, string> = ownerHeaders) =>
    server.inject({ method: 'POST', url: `/v1/entries/${sessionId}/spot`, headers, payload: { spotNumber } });
  return { ...configured, answer };
}
