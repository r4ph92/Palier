import { ARCHIVO_400, ARCHIVO_600, besideModule, CSS, FONT, HTML, JAVASCRIPT, PLEX_MONO_500, type StaticAsset } from '../staticAssets.ts';

const ENTRY_PAGE = 'entry.html';
const SESSION_PAGE = 'session.html';
// The printed QR is https://palier.app/q/<token> (decision 007): a browser that is not the app lands on this page.
export const ENTRY_PAGE_URL = '/q/:token';
// #56: one address for every visitor; the cookie, never the address, says whose session it is.
export const SESSION_PAGE_URL = '/session';
// A link with a spot number or an id after /session opens the same page, which reads none of it.
const SESSION_PAGE_ANY_SUFFIX = '/session/:ignored';

function inPageFolder(fileName: string): () => URL {
  return besideModule(import.meta.url, `page/${fileName}`);
}

export const WEB_PAGE_ASSETS: Readonly<Record<string, StaticAsset>> = {
  [ENTRY_PAGE]: { contentType: HTML, location: inPageFolder(ENTRY_PAGE) },
  [SESSION_PAGE]: { contentType: HTML, location: inPageFolder(SESSION_PAGE) },
  'entry.css': { contentType: CSS, location: inPageFolder('entry.css') },
  'entryPage.js': { contentType: JAVASCRIPT, location: inPageFolder('entryPage.js') },
  'entryApi.js': { contentType: JAVASCRIPT, location: inPageFolder('entryApi.js') },
  'entryFlow.js': { contentType: JAVASCRIPT, location: inPageFolder('entryFlow.js') },
  'entryRender.js': { contentType: JAVASCRIPT, location: inPageFolder('entryRender.js') },
  'entryText.js': { contentType: JAVASCRIPT, location: inPageFolder('entryText.js') },
  'sessionPage.js': { contentType: JAVASCRIPT, location: inPageFolder('sessionPage.js') },
  'sessionClaim.js': { contentType: JAVASCRIPT, location: inPageFolder('sessionClaim.js') },
  'sessionTextLink.js': { contentType: JAVASCRIPT, location: inPageFolder('sessionTextLink.js') },
  'sessionRender.js': { contentType: JAVASCRIPT, location: inPageFolder('sessionRender.js') },
  'sessionText.js': { contentType: JAVASCRIPT, location: inPageFolder('sessionText.js') },
  'stripeCheckout.js': { contentType: JAVASCRIPT, location: inPageFolder('stripeCheckout.js') },
  'Archivo_400Regular.ttf': { contentType: FONT, location: ARCHIVO_400 },
  'Archivo_600SemiBold.ttf': { contentType: FONT, location: ARCHIVO_600 },
  'IBMPlexMono_500Medium.ttf': { contentType: FONT, location: PLEX_MONO_500 },
};

const PAGE_URLS: Readonly<Record<string, readonly string[]>> = {
  [ENTRY_PAGE]: [ENTRY_PAGE_URL],
  [SESSION_PAGE]: [SESSION_PAGE_URL, SESSION_PAGE_ANY_SUFFIX],
};

export function webPageAssetUrls(fileName: string): readonly string[] {
  return PAGE_URLS[fileName] ?? [`/web/${fileName}`];
}
