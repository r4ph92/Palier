import type { FastifyInstance } from 'fastify';
import type { MessageCapture } from '../../infrastructure/messages/MessageCapture.ts';

export const DEMO_MESSAGES_URL = '/demo/messages';

// Exists only with MESSAGE_DELIVERY=captured, which only a development or test environment accepts: it shows what a provider would have sent.
export function registerDemoMessageRoutes(server: FastifyInstance, capture: MessageCapture): void {
  server.get(DEMO_MESSAGES_URL, async (_request, reply) => reply.header('cache-control', 'no-store').send({ messages: capture.recent() }));
}
