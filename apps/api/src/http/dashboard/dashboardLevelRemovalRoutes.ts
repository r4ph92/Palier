import type { DashboardLotMap } from '@palier/shared-types';
import type { FastifyInstance } from 'fastify';
import { removeLevelOfMember, type LevelRemovalSources } from '../../domain/dashboard/levelRemoval.ts';
import { dashboardLotMapSchema, lotLevelParametersSchema } from '../schemas/lotMapSchemas.ts';
import { createSlidingWindowLimiter } from '../slidingWindowLimiter.ts';
import type { DashboardRouteDependencies } from './DashboardRouteDependencies.ts';
import { DashboardHttpRefusal } from './DashboardHttpRefusal.ts';
import { memberLotOf, refuseMalformedRequest, type LevelParams } from './memberRequest.ts';
import { requireDashboardUser, signedInDashboardUser } from './requireDashboardUser.ts';

const LEVEL_ROUTE = '/v1/dashboard/lots/:id/levels/:levelId';
// Each removal takes the lot lock that entries wait for, like an aisle removal, and gets the same budget.
const REMOVAL_LIMIT = 30;
const REMOVAL_WINDOW_SECONDS = 10 * 60;

// A malformed level id answers the lot's 404 too, and onRequest refuses a visitor without a session before anything is read.
export function registerDashboardLevelRemovalRoutes(scope: FastifyInstance, { access, operators, maps, levelRemovals, clock }: DashboardRouteDependencies): void {
  const sources: LevelRemovalSources = { operators, maps, levelRemovals, clock };
  const limiter = createSlidingWindowLimiter(REMOVAL_LIMIT, REMOVAL_WINDOW_SECONDS * 1000);
  const schema = { params: lotLevelParametersSchema, response: { 200: dashboardLotMapSchema } };
  const onRequest = requireDashboardUser(access.sessions);
  scope.delete<{ readonly Params: LevelParams }>(LEVEL_ROUTE, { onRequest, attachValidation: true, schema }, (request, reply): Promise<DashboardLotMap> => {
    refuseMalformedRequest(request);
    if (!limiter.allow(signedInDashboardUser(request).id)) {
      reply.header('Retry-After', REMOVAL_WINDOW_SECONDS);
      throw new DashboardHttpRefusal('TOO_MANY_LEVEL_REMOVALS');
    }
    return removeLevelOfMember(sources, { ...memberLotOf(request), levelId: request.params.levelId });
  });
}
