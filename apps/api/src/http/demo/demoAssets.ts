import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export interface DemoAsset {
  readonly contentType: string;
  readonly location: () => URL;
}

const CONSOLE_PAGE = 'console.html';
const JAVASCRIPT = 'text/javascript; charset=utf-8';
const FONT = 'font/ttf';
const resolvePackageFile = (specifier: string): string => createRequire(import.meta.url).resolve(specifier);

function besideThisFile(fileName: string): () => URL {
  return () => new URL(fileName, import.meta.url);
}

// Resolved on demand: a server without demo mode never needs the font packages to be installed.
function fromPackage(specifier: string): () => URL {
  return () => pathToFileURL(resolvePackageFile(specifier));
}

export const DEMO_ASSETS: Readonly<Record<string, DemoAsset>> = {
  [CONSOLE_PAGE]: { contentType: 'text/html; charset=utf-8', location: besideThisFile(CONSOLE_PAGE) },
  'console.css': { contentType: 'text/css; charset=utf-8', location: besideThisFile('console.css') },
  'console.js': { contentType: JAVASCRIPT, location: besideThisFile('console.js') },
  'commandFeed.js': { contentType: JAVASCRIPT, location: besideThisFile('commandFeed.js') },
  'commandPolling.js': { contentType: JAVASCRIPT, location: besideThisFile('commandPolling.js') },
  'consoleRender.js': { contentType: JAVASCRIPT, location: besideThisFile('consoleRender.js') },
  'consoleText.js': { contentType: JAVASCRIPT, location: besideThisFile('consoleText.js') },
  'consoleTranslations.js': { contentType: JAVASCRIPT, location: besideThisFile('consoleTranslations.js') },
  'gateApi.js': { contentType: JAVASCRIPT, location: besideThisFile('gateApi.js') },
  'loopPress.js': { contentType: JAVASCRIPT, location: besideThisFile('loopPress.js') },
  'presenceArming.js': { contentType: JAVASCRIPT, location: besideThisFile('presenceArming.js') },
  'vehiclePresence.js': { contentType: JAVASCRIPT, location: besideThisFile('vehiclePresence.js') },
  'languageStorage.js': { contentType: JAVASCRIPT, location: besideThisFile('languageStorage.js') },
  'sendForCurrentKey.js': { contentType: JAVASCRIPT, location: besideThisFile('sendForCurrentKey.js') },
  'busyMessage.js': { contentType: JAVASCRIPT, location: besideThisFile('busyMessage.js') },
  'pressOutcome.js': { contentType: JAVASCRIPT, location: besideThisFile('pressOutcome.js') },
  'debounce.js': { contentType: JAVASCRIPT, location: besideThisFile('debounce.js') },
  'keyField.js': { contentType: JAVASCRIPT, location: besideThisFile('keyField.js') },
  'gateIdentity.js': { contentType: JAVASCRIPT, location: besideThisFile('gateIdentity.js') },
  'gateAction.js': { contentType: JAVASCRIPT, location: besideThisFile('gateAction.js') },
  'gateRefusals.js': { contentType: JAVASCRIPT, location: besideThisFile('gateRefusals.js') },
  'gateHeartbeat.js': { contentType: JAVASCRIPT, location: besideThisFile('gateHeartbeat.js') },
  'offlineControls.js': { contentType: JAVASCRIPT, location: besideThisFile('offlineControls.js') },
  'offlineMode.js': { contentType: JAVASCRIPT, location: besideThisFile('offlineMode.js') },
  'queueStorage.js': { contentType: JAVASCRIPT, location: besideThisFile('queueStorage.js') },
  'siteStorage.js': { contentType: JAVASCRIPT, location: besideThisFile('siteStorage.js') },
  'readerRead.js': { contentType: JAVASCRIPT, location: besideThisFile('readerRead.js') },
  'testPassage.js': { contentType: JAVASCRIPT, location: besideThisFile('testPassage.js') },
  'Archivo_400Regular.ttf': {
    contentType: FONT,
    location: fromPackage('@expo-google-fonts/archivo/400Regular/Archivo_400Regular.ttf'),
  },
  'Archivo_600SemiBold.ttf': {
    contentType: FONT,
    location: fromPackage('@expo-google-fonts/archivo/600SemiBold/Archivo_600SemiBold.ttf'),
  },
  'IBMPlexMono_400Regular.ttf': {
    contentType: FONT,
    location: fromPackage('@expo-google-fonts/ibm-plex-mono/400Regular/IBMPlexMono_400Regular.ttf'),
  },
  'IBMPlexMono_500Medium.ttf': {
    contentType: FONT,
    location: fromPackage('@expo-google-fonts/ibm-plex-mono/500Medium/IBMPlexMono_500Medium.ttf'),
  },
};

export function demoAssetUrl(fileName: string): string {
  return fileName === CONSOLE_PAGE ? '/demo/console' : `/demo/${fileName}`;
}
