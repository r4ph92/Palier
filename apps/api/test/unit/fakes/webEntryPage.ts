import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ApiResponse, EntryApi } from '../../../src/http/web/page/entryApi.js';
import { applyLanguage, findEntryPage, renderQuote, type EntryPage } from '../../../src/http/web/page/entryRender.js';
import type { Language } from '../../../src/http/web/page/entryText.js';

// jsdom's URL refuses Node's file URLs, so the page is found by path.
const PAGE = readFileSync(join(import.meta.dirname, '../../../src/http/web/page/entry.html'), 'utf8');
export const QR = 'palier1.gate.signature';
export const parkingDemoQuote = {
  lotName: 'Parking Démo',
  freeSpotCount: 10,
  tariff: { incrementCents: 75, incrementMinutes: 15, dailyCapCents: 2500 },
  holdCents: 2500,
  checkout: { kind: 'simulated' },
  openSessionHere: false,
} as const;

export function showPage(language: Language = 'fr'): EntryPage {
  document.documentElement.innerHTML = PAGE.replace(/^<!doctype html>\s*<html lang="fr">/, '').replace(/<\/html>\s*$/, '');
  applyLanguage(document, language);
  const page = findEntryPage(document);
  renderQuote(page, language, parkingDemoQuote);
  return page;
}

export function within<Element extends HTMLElement = HTMLElement>(parent: ParentNode, selector: string): Element {
  const found = parent.querySelector<Element>(selector);
  if (found === null) {
    throw new Error(`Missing ${selector}`);
  }
  return found;
}
export const visible = (element: HTMLElement) => !element.hidden;

const PREPARED: ApiResponse = { status: 200, body: { paymentIntentId: 'pi_visitor', clientSecret: 'pi_visitor_secret' } };
export const ADMITTED: ApiResponse = { status: 201, body: { spot: { number: 'A-1', levelCode: 'P1', aisleCode: 'A' }, barrierOpened: true } };

// The API as the page sees it, answering what each test scripts; it records what the page sent.
export class ScriptedApi implements EntryApi {
  readonly entries: string[] = [];
  readonly exits: string[] = [];
  readonly preparedLanguages: string[] = [];
  prepared: ApiResponse = PREPARED;
  entered: ApiResponse[] = [ADMITTED];
  left: ApiResponse = { status: 200, body: {} };

  quote(): Promise<ApiResponse> {
    return Promise.resolve({ status: 200, body: { ...parkingDemoQuote } });
  }

  prepare(_qrContent: string, language: Language): Promise<ApiResponse> {
    this.preparedLanguages.push(language);
    return Promise.resolve(this.prepared);
  }

  enter(_qrContent: string, paymentIntentId: string): Promise<ApiResponse> {
    this.entries.push(paymentIntentId);
    return Promise.resolve(this.entered.shift() ?? { status: 0, body: {} });
  }

  leave(qrContent: string): Promise<ApiResponse> {
    this.exits.push(qrContent);
    return Promise.resolve(this.left);
  }
}
