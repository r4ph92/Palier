import type { FastifyInstance } from 'fastify';
import type { SessionAccess } from '../../domain/sessions/sessionTokens.ts';
import { requireLocalRequest } from '../requireLocalRequest.ts';
import { registerTestClockRoutes, type TestClockRouteDependencies } from './testClockRoutes.ts';
import { registerTestSignInRoutes } from './testSignInRoutes.ts';

// Their own scope, so the local-only check covers every test route and nothing else.
export function registerTestRoutes(server: FastifyInstance, access: SessionAccess, testTools: TestClockRouteDependencies): void {
  void server.register(async (testScope) => {
    testScope.addHook('onRequest', requireLocalRequest());
    registerTestSignInRoutes(testScope, access);
    registerTestClockRoutes(testScope, testTools);
  });
}
