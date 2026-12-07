import fastifyCookie from '@fastify/cookie';
import type { FastifyInstance } from 'fastify';
import { signOutDashboardUser } from '../../domain/dashboard/dashboardSessions.ts';
import type { DashboardRouteDependencies } from './DashboardRouteDependencies.ts';
import { registerDashboardAisleMinorRoutes } from './dashboardAisleMinorRoutes.ts';
import { registerDashboardAisleRemovalRoutes } from './dashboardAisleRemovalRoutes.ts';
import { registerDashboardLevelRemovalRoutes } from './dashboardLevelRemovalRoutes.ts';
import { registerDashboardEquipmentRoutes } from './dashboardEquipmentRoutes.ts';
import { registerDashboardExitRoutes } from './dashboardExitRoutes.ts';
import { registerDashboardGateSecretRoutes } from './dashboardGateSecretRoutes.ts';
import { registerDashboardLotGateRoutes } from './dashboardLotGateRoutes.ts';
import { registerDashboardLotMapRoutes } from './dashboardLotMapRoutes.ts';
import { registerDashboardLotPublicationRoutes } from './dashboardLotPublicationRoutes.ts';
import { registerDashboardLotRoutes } from './dashboardLotRoutes.ts';
import { registerDashboardLotSpotRoutes } from './dashboardLotSpotRoutes.ts';
import { registerDashboardOccupancyRoutes } from './dashboardOccupancyRoutes.ts';
import { registerDashboardOperatorRoutes } from './dashboardOperatorRoutes.ts';
import { registerDashboardSessionRoutes } from './dashboardSessionRoutes.ts';
import { registerDashboardSpotCheckRoutes } from './dashboardSpotCheckRoutes.ts';
import { registerDashboardStaleSessionRoutes } from './dashboardStaleSessionRoutes.ts';
import { registerDashboardStripeRoutes } from './dashboardStripeRoutes.ts';
import { clearDashboardCookie, dashboardCookieToken } from './dashboardSessionCookie.ts';
import { registerDashboardTestSignInRoutes } from './dashboardTestSignInRoutes.ts';
import { handleDashboardError } from './handleDashboardError.ts';
import { requireDashboardWriteHeader } from './requireDashboardWriteHeader.ts';
import { strictValidatorCompiler } from './strictValidatorCompiler.ts';

const NO_CONTENT = 204;

// The cookie plugin, the write header, the strict validator and the error handler stay inside this scope: the app's routes never read cookies.
export async function registerDashboardRoutes(scope: FastifyInstance, dependencies: DashboardRouteDependencies): Promise<void> {
  await scope.register(fastifyCookie);
  scope.decorateRequest('dashboardUser', null);
  scope.setValidatorCompiler(strictValidatorCompiler);
  scope.setErrorHandler(handleDashboardError);
  scope.addHook('onRequest', requireDashboardWriteHeader);
  registerSignOutRoute(scope, dependencies);
  registerDashboardOperatorRoutes(scope, dependencies);
  registerDashboardStripeRoutes(scope, dependencies);
  registerLotFeatureRoutes(scope, dependencies);
  if (dependencies.testSignInEnabled) {
    registerDashboardTestSignInRoutes(scope, dependencies);
  }
}

function registerLotFeatureRoutes(scope: FastifyInstance, dependencies: DashboardRouteDependencies): void {
  registerDashboardLotRoutes(scope, dependencies);
  registerDashboardOccupancyRoutes(scope, dependencies);
  registerDashboardLotMapRoutes(scope, dependencies);
  registerDashboardAisleMinorRoutes(scope, dependencies);
  registerDashboardAisleRemovalRoutes(scope, dependencies);
  registerDashboardLevelRemovalRoutes(scope, dependencies);
  registerDashboardEquipmentRoutes(scope, dependencies);
  registerDashboardLotSpotRoutes(scope, dependencies);
  registerDashboardSpotCheckRoutes(scope, dependencies);
  registerDashboardSessionRoutes(scope, dependencies);
  registerDashboardStaleSessionRoutes(scope, dependencies);
  registerDashboardExitRoutes(scope, dependencies);
  registerDashboardLotGateRoutes(scope, dependencies);
  registerDashboardGateSecretRoutes(scope, dependencies);
  registerDashboardLotPublicationRoutes(scope, dependencies);
}

// Signing out always clears the cookie, even when the session had already ended.
function registerSignOutRoute(scope: FastifyInstance, { access, secureCookies }: DashboardRouteDependencies): void {
  scope.post('/v1/dashboard/sign-out', async (request, reply) => {
    const token = dashboardCookieToken(request);
    if (token !== null) {
      await signOutDashboardUser(access.sessions, token);
    }
    clearDashboardCookie(reply, secureCookies);
    return reply.status(NO_CONTENT).send();
  });
}
