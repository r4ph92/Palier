import type { DashboardUser } from '@palier/shared-types';
import { act } from '@testing-library/react';
import { vi } from 'vitest';
import { type FakeAnswer, type FakeApiState, meFor, seededLots, seededOccupancy } from './fakeDashboardData.ts';
import { routeRequest } from './fakeDashboardRoutes.ts';
import { seededEquipment } from './fakeEquipmentData.ts';
import { seededGates } from './fakeGateData.ts';
import { seededMaps } from './fakeMapData.ts';
import { seededPublication } from './fakePublicationData.ts';
import { seededSessions } from './fakeSessionData.ts';
import { seededExitShares } from './fakeExitData.ts';
import { seededStaleSessions } from './fakeStaleSessionData.ts';
import { seededSpots, seededSpotsToCheck } from './fakeSpotData.ts';

export { garageRoy, julie, lavoie, nouvelOperateur, parkingDemo, parkingDemoOccupancy, pierre, sophie } from './fakeDashboardData.ts';

interface FakeApiOptions {
  readonly signedInAs?: DashboardUser;
  readonly testUsersListed?: boolean;
  readonly answers?: Readonly<Record<string, FakeAnswer>>;
}

// Stands in for the API behind the Vite proxy: same paths, same status codes, same error bodies.
export function installFakeApi({ signedInAs, testUsersListed = true, answers = {} }: FakeApiOptions = {}): FakeApiState {
  const me = signedInAs === undefined ? null : meFor(signedInAs);
  const seeded = { lots: seededLots(), occupancy: seededOccupancy(), maps: seededMaps(), equipment: seededEquipment(), spots: seededSpots(), spotsToCheck: seededSpotsToCheck(), sessions: seededSessions(), staleSessions: seededStaleSessions(), exitShares: seededExitShares(), gates: seededGates(), publication: seededPublication(), pricingHistory: new Map() };
  const state: FakeApiState = { me, testUsersListed, requests: [], answers: new Map(Object.entries(answers)), answered: [], ...seeded };
  vi.stubGlobal('fetch', vi.fn((input: string, init?: RequestInit) => toResponse(state, routeRequest(state, input, init))));
  return state;
}

export async function allAnswersReceived(api: FakeApiState): Promise<void> {
  await act(async () => {
    await Promise.all(api.answered);
  });
}

function toResponse(state: FakeApiState, answer: FakeAnswer): Promise<Response> {
  if (answer === 'pending') {
    return new Promise(() => undefined);
  }
  const body = answer.body === undefined ? null : JSON.stringify(answer.body);
  const response = Promise.resolve(new Response(body, { status: answer.status, headers: { 'content-type': 'application/json' } }));
  state.answered.push(response);
  return response;
}
