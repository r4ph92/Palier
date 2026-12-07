import type { WebSessionRecord } from './WebSessionFinder.ts';

export type SessionLinkLanguage = 'fr' | 'en';

const HEADLINES: Readonly<Record<SessionLinkLanguage, (spot: string, lotName: string) => string>> = {
  fr: (spot, lotName) => `Palier : votre place ${spot} à ${lotName}`,
  en: (spot, lotName) => `Palier: your spot ${spot} at ${lotName}`,
};

export interface SessionLink {
  readonly webOrigin: string;
  readonly token: string;
}

// Decision 060: the token rides in the fragment, which browsers never send to a server, so no request line or log ever carries it.
export function sessionLinkUrl({ webOrigin, token }: SessionLink): string {
  return `${webOrigin}/session#${token}`;
}

export function sessionLinkText(record: WebSessionRecord, link: SessionLink, language: SessionLinkLanguage): string {
  return `${HEADLINES[language](record.spot.number, record.lotName)}\n${sessionLinkUrl(link)}`;
}
