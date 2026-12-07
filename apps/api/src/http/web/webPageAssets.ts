import { ARCHIVO_400, ARCHIVO_600, besideModule, CSS, FONT, HTML, JAVASCRIPT, PLEX_MONO_500, type StaticAsset } from '../staticAssets.ts';

const ENTRY_PAGE = 'entry.html';
// The printed QR is https://palier.app/q/<token> (decision 007): a browser that is not the app lands on this page.
export const ENTRY_PAGE_URL = '/q/:token';

function inPageFolder(fileName: string): () => URL {
  return besideModule(import.meta.url, `page/${fileName}`);
}

export const WEB_PAGE_ASSETS: Readonly<Record<string, StaticAsset>> = {
  [ENTRY_PAGE]: { contentType: HTML, location: inPageFolder(ENTRY_PAGE) },
  'entry.css': { contentType: CSS, location: inPageFolder('entry.css') },
  'entryPage.js': { contentType: JAVASCRIPT, location: inPageFolder('entryPage.js') },
  'entryApi.js': { contentType: JAVASCRIPT, location: inPageFolder('entryApi.js') },
  'entryFlow.js': { contentType: JAVASCRIPT, location: inPageFolder('entryFlow.js') },
  'entryRender.js': { contentType: JAVASCRIPT, location: inPageFolder('entryRender.js') },
  'entryText.js': { contentType: JAVASCRIPT, location: inPageFolder('entryText.js') },
  'stripeCheckout.js': { contentType: JAVASCRIPT, location: inPageFolder('stripeCheckout.js') },
  'Archivo_400Regular.ttf': { contentType: FONT, location: ARCHIVO_400 },
  'Archivo_600SemiBold.ttf': { contentType: FONT, location: ARCHIVO_600 },
  'IBMPlexMono_500Medium.ttf': { contentType: FONT, location: PLEX_MONO_500 },
};

export function webPageAssetUrl(fileName: string): string {
  return fileName === ENTRY_PAGE ? ENTRY_PAGE_URL : `/web/${fileName}`;
}
