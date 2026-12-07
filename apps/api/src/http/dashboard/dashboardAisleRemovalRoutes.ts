import type { DashboardLotMap } from '@palier/shared-types';
import type { FastifyInstance } from 'fastify';
import { removeAisleOfMember, type AisleRemovalSources } from '../../domain/dashboard/aisleRemoval.ts';
import { dashboardLotMapSchema } from '../schemas/lotMapSchemas.ts';
import { lotAisleParametersSchema } from '../schemas/lotSpotSchemas.ts';
import { createSlidingWindowLimiter } from '../slidingWindowLimiter.ts';
import type { DashboardRouteDependencies } from './DashboardRouteDependencies.ts';
import { DashboardHttpRefusal } from './DashboardHttpRefusal.ts';
import { memberLotOf, refuseMalformedRequest, type AisleParams } from './memberRequest.ts';
import { requireDashboardUser, signedInDashboardUser } from './requireDashboardUser.ts';

const AISLE_ROUTE = '/v1/dashboard/lots/:id/aisles/:aisleId';
// Each removal takes the lot lock that entries wait for, and with re-adding aisles a burst would churn the lot's map.
const REMOVAL_LIMIT = 30;
const REMOVAL_WINDOW_SECONDS = 10 * 60;

// A malformed aisle id answers the lot's 404 too, and onRequest refuses a visitor without a session before anything is read.
export function registerDashboardAisleRemovalRoutes(scope: FastifyInstance, { access, operators, maps, aisleRemovals, clock }: DashboardRouteDependencies): void {
  const sources: AisleRemovalSources = { operators, maps, aisleRemovals, clock };
  const limiter = createSlidingWindowLimiter(REMOVAL_LIMIT, REMOVAL_WINDOW_SECONDS * 1000);
  const schema = { params: lotAisleParametersSchema, response: { 200: dashboardLotMapSchema } };
  const onRequest = requireDashboardUser(access.sessions);
  scope.delete<{ readonly Params: AisleParams }>(AISLE_ROUTE, { onRequest, attachValidation: true, schema }, (request, reply): Promise<DashboardLotMap> => {
    refuseMalformedRequest(request);
    if (!limiter.allow(signedInDashboardUser(request).id)) {
      reply.header('Retry-After', REMOVAL_WINDOW_SECONDS);
      throw new DashboardHttpRefusal('TOO_MANY_AISLE_REMOVALS');
    }
    return removeAisleOfMember(sources, { ...memberLotOf(request), aisleId: request.params.aisleId });
  });
}
