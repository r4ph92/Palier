import type { DashboardLotMap } from '@palier/shared-types';
import type { AisleMinorChange } from '@palier/shared-types/aisleMinor';
import type { FastifyInstance } from 'fastify';
import { changeAisleMinorOfMember, type AisleMinorSources } from '../../domain/dashboard/aisleMinor.ts';
import { aisleMinorBodySchema } from '../schemas/aisleMinorSchemas.ts';
import { dashboardLotMapSchema } from '../schemas/lotMapSchemas.ts';
import { lotAisleParametersSchema } from '../schemas/lotSpotSchemas.ts';
import { createSlidingWindowLimiter } from '../slidingWindowLimiter.ts';
import type { DashboardRouteDependencies } from './DashboardRouteDependencies.ts';
import { DashboardHttpRefusal } from './DashboardHttpRefusal.ts';
import { memberLotOf, refuseMalformedRequest, type AisleParams } from './memberRequest.ts';
import { requireDashboardUser, signedInDashboardUser } from './requireDashboardUser.ts';

const AISLE_MINOR_ROUTE = '/v1/dashboard/lots/:id/aisles/:aisleId/beacon-minor';
// Each change takes the lot lock that entries wait for, so a burst would hold drivers at the gate.
const MINOR_CHANGE_LIMIT = 30;
const MINOR_CHANGE_WINDOW_SECONDS = 10 * 60;

type ChangeAisleMinor = { readonly Params: AisleParams; readonly Body: AisleMinorChange };

// A malformed aisle id answers the lot's 404 too, and onRequest refuses a visitor without a session before the body is read.
export function registerDashboardAisleMinorRoutes(scope: FastifyInstance, { access, operators, maps, aisleMinors, clock }: DashboardRouteDependencies): void {
  const sources: AisleMinorSources = { operators, maps, aisleMinors, clock };
  const limiter = createSlidingWindowLimiter(MINOR_CHANGE_LIMIT, MINOR_CHANGE_WINDOW_SECONDS * 1000);
  const schema = { params: lotAisleParametersSchema, body: aisleMinorBodySchema, response: { 200: dashboardLotMapSchema } };
  const onRequest = requireDashboardUser(access.sessions);
  scope.put<ChangeAisleMinor>(AISLE_MINOR_ROUTE, { onRequest, attachValidation: true, schema }, (request, reply): Promise<DashboardLotMap> => {
    refuseMalformedRequest(request);
    if (!limiter.allow(signedInDashboardUser(request).id)) {
      reply.header('Retry-After', MINOR_CHANGE_WINDOW_SECONDS);
      throw new DashboardHttpRefusal('TOO_MANY_MINOR_CHANGES');
    }
    return changeAisleMinorOfMember(sources, { ...memberLotOf(request), aisleId: request.params.aisleId }, request.body);
  });
}
