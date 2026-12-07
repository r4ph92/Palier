import type { FastifyInstance } from 'fastify';
import type { MessageCapture } from '../../infrastructure/messages/MessageCapture.ts';
import { registerDemoConsoleRoutes } from './demoConsoleRoutes.ts';
import { registerDemoMessageRoutes } from './demoMessageRoutes.ts';

export interface DemoRouteSwitches {
  readonly demoMode: boolean;
  readonly capturedMessages: MessageCapture | undefined;
}

// Each one exists only behind its own switch: DEMO_MODE for the console, MESSAGE_DELIVERY=captured for the messages.
export function registerDemoRoutes(server: FastifyInstance, { demoMode, capturedMessages }: DemoRouteSwitches): void {
  if (demoMode) {
    registerDemoConsoleRoutes(server);
  }
  if (capturedMessages !== undefined) {
    registerDemoMessageRoutes(server, capturedMessages);
  }
}
