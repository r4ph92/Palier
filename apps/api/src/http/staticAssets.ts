import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

// A file the server sends as it is: the demo console and the web entry page.
export interface StaticAsset {
  readonly contentType: string;
  readonly location: () => URL;
}

export const HTML = 'text/html; charset=utf-8';
export const CSS = 'text/css; charset=utf-8';
export const JAVASCRIPT = 'text/javascript; charset=utf-8';
export const FONT = 'font/ttf';

export function besideModule(moduleUrl: string, fileName: string): () => URL {
  return () => new URL(fileName, moduleUrl);
}

// Resolved on demand: a server that never serves the file never needs its package to be installed.
export function fromPackage(specifier: string): () => URL {
  return () => pathToFileURL(createRequire(import.meta.url).resolve(specifier));
}

// The fonts of docs/design.md, as @expo-google-fonts ships them.
export const ARCHIVO_400 = fromPackage('@expo-google-fonts/archivo/400Regular/Archivo_400Regular.ttf');
export const ARCHIVO_600 = fromPackage('@expo-google-fonts/archivo/600SemiBold/Archivo_600SemiBold.ttf');
export const PLEX_MONO_400 = fromPackage('@expo-google-fonts/ibm-plex-mono/400Regular/IBMPlexMono_400Regular.ttf');
export const PLEX_MONO_500 = fromPackage('@expo-google-fonts/ibm-plex-mono/500Medium/IBMPlexMono_500Medium.ttf');
