import type { Dictionary } from '../i18n/fr.ts';

interface LotSubpageDeclaration {
  readonly page: string;
  readonly segment: string;
  readonly linkText: (text: Dictionary) => string;
}

// The one place a lot's sub-page is declared: its route, its address and the text of its link on the lot page, in link order.
export const LOT_SUBPAGES = [
  { page: 'occupancy', segment: 'occupancy', linkText: (text) => text.lot.occupancyLink },
  { page: 'sessions', segment: 'sessions', linkText: (text) => text.sessions.link },
  { page: 'spotsToCheck', segment: 'spots-to-check', linkText: (text) => text.spotsToCheck.title },
  { page: 'staleSessions', segment: 'stale-sessions', linkText: (text) => text.staleSessions.title },
  { page: 'exits', segment: 'exits', linkText: (text) => text.exits.title },
  { page: 'map', segment: 'map', linkText: (text) => text.lot.mapLink },
  { page: 'equipment', segment: 'equipment', linkText: (text) => text.lot.equipmentLink },
  { page: 'gates', segment: 'gates', linkText: (text) => text.lot.gatesLink },
  { page: 'publication', segment: 'publication', linkText: (text) => text.publication.lotLink },
] as const satisfies readonly LotSubpageDeclaration[];

export type LotSubpageName = (typeof LOT_SUBPAGES)[number]['page'];

export type Route =
  | { readonly page: 'home' }
  | { readonly page: 'newLot' }
  | { readonly page: 'lot'; readonly lotId: string }
  | { readonly page: LotSubpageName; readonly lotId: string }
  | { readonly page: 'session'; readonly lotId: string; readonly sessionId: string }
  | { readonly page: 'notFound' };
export const NEW_LOT_PATH = '/lots/new';

const LOT_PATH = /^\/lots\/([^/]+)\/?$/;
const SESSION_PATH = /^\/lots\/([^/]+)\/sessions\/([^/]+)\/?$/;
const LOT_SUBPAGE_PATTERNS = LOT_SUBPAGES.map(({ page, segment }) => [page, new RegExp(`^/lots/([^/]+)/${segment}/?$`)] as const);
const SEGMENT_OF = Object.fromEntries(LOT_SUBPAGES.map(({ page, segment }) => [page, segment])) as Record<LotSubpageName, string>;

export function routeOf(pathname: string): Route {
  if (pathname === '/' || pathname === '') {
    return { page: 'home' };
  }
  // Before the lot pattern, which "new" would match as a lot id.
  if (pathname === NEW_LOT_PATH || pathname === `${NEW_LOT_PATH}/`) {
    return { page: 'newLot' };
  }
  const lotSubpage = lotSubpageOf(pathname) ?? sessionRouteOf(pathname);
  if (lotSubpage !== null) {
    return lotSubpage;
  }
  const lotId = decodedSegment(LOT_PATH.exec(pathname)?.[1]);
  return lotId === null ? { page: 'notFound' } : { page: 'lot', lotId };
}

function lotSubpageOf(pathname: string): Route | null {
  for (const [page, pattern] of LOT_SUBPAGE_PATTERNS) {
    const lotId = decodedSegment(pattern.exec(pathname)?.[1]);
    if (lotId !== null) {
      return { page, lotId };
    }
  }
  return null;
}

function sessionRouteOf(pathname: string): Route | null {
  const [, encodedLotId, encodedSessionId] = SESSION_PATH.exec(pathname) ?? [];
  const lotId = decodedSegment(encodedLotId);
  const sessionId = decodedSegment(encodedSessionId);
  return lotId === null || sessionId === null ? null : { page: 'session', lotId, sessionId };
}

// A typed or pasted address can hold a broken escape such as "%E0%A4%A", which decodeURIComponent refuses.
function decodedSegment(segment: string | undefined): string | null {
  if (segment === undefined) {
    return null;
  }
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

export function lotPath(lotId: string): string {
  return `/lots/${encodeURIComponent(lotId)}`;
}

export function lotSubpagePath(page: LotSubpageName, lotId: string): string {
  return `${lotPath(lotId)}/${SEGMENT_OF[page]}`;
}

export const occupancyPath = (lotId: string): string => lotSubpagePath('occupancy', lotId);
export const mapPath = (lotId: string): string => lotSubpagePath('map', lotId);
export const spotsToCheckPath = (lotId: string): string => lotSubpagePath('spotsToCheck', lotId);
export const equipmentPath = (lotId: string): string => lotSubpagePath('equipment', lotId);
export const gatesPath = (lotId: string): string => lotSubpagePath('gates', lotId);
export const publicationPath = (lotId: string): string => lotSubpagePath('publication', lotId);
export const sessionsPath = (lotId: string): string => lotSubpagePath('sessions', lotId);
export const staleSessionsPath = (lotId: string): string => lotSubpagePath('staleSessions', lotId);
export const exitsPath = (lotId: string): string => lotSubpagePath('exits', lotId);

export function sessionPath(lotId: string, sessionId: string): string {
  return `${sessionsPath(lotId)}/${encodeURIComponent(sessionId)}`;
}

export const HOME_PATH = '/';
