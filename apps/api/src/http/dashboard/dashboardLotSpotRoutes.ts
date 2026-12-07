import type { DashboardAisleSpots } from '@palier/shared-types';
import type { AddSpotsRequest, SpotAttributes } from '@palier/shared-types/spotDraft';
import type { FastifyInstance, FastifyReply, FastifyRequest, onRequestAsyncHookHandler } from 'fastify';
import { addSpotsOfMember, changeSpotOfMember, readAisleSpotsOfMember, putSpotBackInServiceOfMember, removeSpotOfMember, takeSpotOutOfServiceOfMember, type LotSpotSources, type MemberAisle } from '../../domain/dashboard/lotSpots.ts';
import { addSpotsBodySchema, dashboardAisleSpotsSchema, lotAisleParametersSchema, lotSpotParametersSchema, spotAttributesBodySchema, spotServiceBodySchema } from '../schemas/lotSpotSchemas.ts';
import { createSlidingWindowLimiter, type SlidingWindowLimiter } from '../slidingWindowLimiter.ts';
import type { DashboardRouteDependencies } from './DashboardRouteDependencies.ts';
import { memberLotOf, memberSpotOf, refuseMalformedRequest, SPOT_ROUTE, type AisleParams, type SpotParams } from './memberRequest.ts';
import { DashboardHttpRefusal } from './DashboardHttpRefusal.ts';
import { requireDashboardUser, signedInDashboardUser } from './requireDashboardUser.ts';

interface SpotRoutesContext {
  readonly scope: FastifyInstance;
  readonly sources: LotSpotSources;
  // onRequest, not preHandler: body and params validation run before preHandler, so a visitor without a session is refused first.
  readonly onRequest: onRequestAsyncHookHandler;
}

const CREATED = 201;
const AISLE_SPOTS_ROUTE = '/v1/dashboard/lots/:id/aisles/:aisleId/spots';
const SPOT_SERVICE_ROUTE = `${SPOT_ROUTE}/service`;
// A burst of service changes makes the drivers' free-spot count flicker and costs a write each time.
const SERVICE_CHANGE_LIMIT = 30;
const SERVICE_CHANGE_WINDOW_SECONDS = 10 * 60;

export function registerDashboardLotSpotRoutes(scope: FastifyInstance, { access, operators, spots }: DashboardRouteDependencies): void {
  const context: SpotRoutesContext = { scope, sources: { operators, spots }, onRequest: requireDashboardUser(access.sessions) };
  registerReadSpotsRoute(context);
  registerAddSpotsRoute(context);
  registerChangeSpotRoute(context);
  registerRemoveSpotRoute(context);
  registerSpotServiceRoute(context, createSlidingWindowLimiter(SERVICE_CHANGE_LIMIT, SERVICE_CHANGE_WINDOW_SECONDS * 1000));
}

// A malformed aisle or spot id answers the lot's 404 too: the answer never tells which id was wrong.
function registerReadSpotsRoute({ scope, sources, onRequest }: SpotRoutesContext): void {
  const schema = { params: lotAisleParametersSchema, response: { 200: dashboardAisleSpotsSchema } };
  scope.get<{ readonly Params: AisleParams }>(AISLE_SPOTS_ROUTE, { onRequest, attachValidation: true, schema }, (request): Promise<DashboardAisleSpots> => {
    refuseMalformedRequest(request);
    return readAisleSpotsOfMember(sources, memberAisleOf(request));
  });
}

function registerAddSpotsRoute({ scope, sources, onRequest }: SpotRoutesContext): void {
  const schema = { params: lotAisleParametersSchema, body: addSpotsBodySchema, response: { [CREATED]: dashboardAisleSpotsSchema } };
  type AddSpots = { readonly Params: AisleParams; readonly Body: AddSpotsRequest };
  scope.post<AddSpots>(AISLE_SPOTS_ROUTE, { onRequest, attachValidation: true, schema }, async (request: FastifyRequest<AddSpots>, reply: FastifyReply) => {
    refuseMalformedRequest(request);
    return reply.status(CREATED).send(await addSpotsOfMember(sources, memberAisleOf(request), request.body));
  });
}

function registerChangeSpotRoute({ scope, sources, onRequest }: SpotRoutesContext): void {
  const schema = { params: lotSpotParametersSchema, body: spotAttributesBodySchema, response: { 200: dashboardAisleSpotsSchema } };
  scope.put<{ readonly Params: SpotParams; readonly Body: SpotAttributes }>(SPOT_ROUTE, { onRequest, attachValidation: true, schema }, (request): Promise<DashboardAisleSpots> => {
    refuseMalformedRequest(request);
    return changeSpotOfMember(sources, memberSpotOf(request), request.body);
  });
}

function registerRemoveSpotRoute({ scope, sources, onRequest }: SpotRoutesContext): void {
  const schema = { params: lotSpotParametersSchema, response: { 200: dashboardAisleSpotsSchema } };
  scope.delete<{ readonly Params: SpotParams }>(SPOT_ROUTE, { onRequest, attachValidation: true, schema }, (request): Promise<DashboardAisleSpots> => {
    refuseMalformedRequest(request);
    return removeSpotOfMember(sources, memberSpotOf(request));
  });
}

function registerSpotServiceRoute({ scope, sources, onRequest }: SpotRoutesContext, limiter: SlidingWindowLimiter): void {
  const schema = { params: lotSpotParametersSchema, body: spotServiceBodySchema, response: { 200: dashboardAisleSpotsSchema } };
  scope.put<{ readonly Params: SpotParams; readonly Body: { readonly outOfService: boolean } }>(SPOT_SERVICE_ROUTE, { onRequest, attachValidation: true, schema }, (request, reply): Promise<DashboardAisleSpots> => {
    refuseMalformedRequest(request);
    if (!limiter.allow(signedInDashboardUser(request).id)) {
      reply.header('Retry-After', SERVICE_CHANGE_WINDOW_SECONDS);
      throw new DashboardHttpRefusal('TOO_MANY_SPOT_SERVICE_CHANGES');
    }
    const spot = memberSpotOf(request);
    return request.body.outOfService ? takeSpotOutOfServiceOfMember(sources, spot) : putSpotBackInServiceOfMember(sources, spot);
  });
}

function memberAisleOf(request: FastifyRequest<{ readonly Params: AisleParams }>): MemberAisle {
  return { ...memberLotOf(request), aisleId: request.params.aisleId };
}
