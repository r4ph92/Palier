import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { WebOpenSession } from '@palier/shared-types';
import type { ApiResponse } from '../../../src/http/web/page/entryApi.js';
import type { Language } from '../../../src/http/web/page/entryText.js';
import { applySessionLanguage, findSessionPage, renderSession, type SessionPage } from '../../../src/http/web/page/sessionRender.js';

// jsdom's URL refuses Node's file URLs, so the page is found by path.
const PAGE = readFileSync(join(import.meta.dirname, '../../../src/http/web/page/session.html'), 'utf8');
export const ENTERED_AT = '2026-12-06T13:00:00.000Z';
export const openSession: WebOpenSession = {
  kind: 'open',
  lotName: 'Parking Démo',
  spot: { number: 'A-1', levelCode: 'P1', aisleCode: 'A' },
  enteredAt: ENTERED_AT,
  elapsedMinutes: 50,
  amountCents: 300,
  dailyCapCents: 2500,
};
export const notFound: ApiResponse = { status: 404, body: { statusCode: 404, error: 'SESSION_NOT_FOUND', message: 'No such entry.' } };

export const found = (session: object, textLink = false): ApiResponse => ({ status: 200, body: { session, textLink } });

export function loadSessionPage(): void {
  document.documentElement.innerHTML = PAGE.replace(/^<!doctype html>\s*<html lang="fr">/, '').replace(/<\/html>\s*$/, '');
}

export function showSession(response: ApiResponse, language: Language = 'fr'): SessionPage {
  loadSessionPage();
  applySessionLanguage(document, language);
  const page = findSessionPage(document);
  renderSession(page, language, response);
  return page;
}
