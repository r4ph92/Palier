import type { FastifyInstance } from 'fastify';
import { gateQrLink } from '../../../src/domain/entries/gateToken.ts';
import { ENTREE_DEMO_SECRET, entreeDemoGate } from './entryFakes.ts';

const ENTREE_DEMO_QR = gateQrLink(entreeDemoGate.id, ENTREE_DEMO_SECRET);

export interface CapturedEmail {
  readonly channel: 'email';
  readonly to: string;
  readonly subject: string;
  readonly body: string;
}

// #58: what /demo/messages shows of the emails, newest first. Read through the route, after the answers' onResponse sends ran.
export async function capturedEmails(server: FastifyInstance): Promise<CapturedEmail[]> {
  const shown = await server.inject({ method: 'GET', url: '/demo/messages' });
  return shown.json<{ messages: { channel: string }[] }>().messages.filter((message): message is CapturedEmail => message.channel === 'email');
}

// Pays and enters Parking Démo through Entrée Démo's QR from a page in this language; returns the browser's cookie.
export async function enterFromPageIn(server: FastifyInstance, language: 'fr' | 'en'): Promise<string> {
  const prepared = await server.inject({ method: 'POST', url: '/v1/web/entries/payment', payload: { qrContent: ENTREE_DEMO_QR, language } });
  const { paymentIntentId } = prepared.json<{ paymentIntentId: string }>();
  const entered = await server.inject({ method: 'POST', url: '/v1/web/entries', payload: { qrContent: ENTREE_DEMO_QR, paymentIntentId } });
  return String(entered.headers['set-cookie']).split(';')[0] ?? '';
}

export function replayEntry(server: FastifyInstance, paymentIntentId: string) {
  return server.inject({ method: 'POST', url: '/v1/web/entries', payload: { qrContent: ENTREE_DEMO_QR, paymentIntentId } });
}
