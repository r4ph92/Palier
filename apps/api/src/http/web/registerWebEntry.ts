import type { FastifyInstance } from 'fastify';
import { registerWebEntryRoutes, type WebEntryRouteDependencies } from './webEntryRoutes.ts';
import { registerWebExitRoutes } from './webExitRoutes.ts';
import { registerWebPageRoutes } from './webPageRoutes.ts';
import { registerWebSessionPassRoutes } from './webSessionPassRoutes.ts';
import { registerWebSessionRoutes } from './webSessionRoutes.ts';
import { registerWebSessionTextRoutes } from './webSessionTextRoutes.ts';

// Outside the app's scope: a visitor's browser has no app version, no driver token and no consent to check (decision 054).
// Without its dependencies (tests of other routes), neither the page nor its routes exist.
export function registerWebEntry(server: FastifyInstance, dependencies: WebEntryRouteDependencies | undefined): void {
  if (dependencies === undefined) {
    return;
  }
  registerWebEntryRoutes(server, dependencies);
  registerWebSessionRoutes(server, dependencies);
  registerWebSessionTextRoutes(server, dependencies);
  registerWebSessionPassRoutes(server, dependencies);
  registerWebExitRoutes(server, dependencies);
  registerWebPageRoutes(server);
}
