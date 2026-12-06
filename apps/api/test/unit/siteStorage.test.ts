import { describe, expect, it } from 'vitest';
import { ONLINE } from '../../src/http/demo/offlineControls.js';
import { restoredLanguage, saveLanguage } from '../../src/http/demo/languageStorage.js';
import { restoredConnection, saveConnection } from '../../src/http/demo/queueStorage.js';
import { guardedStorage } from '../../src/http/demo/siteStorage.js';

function refusedAccess(): never {
  throw new DOMException('The operation is insecure.', 'SecurityError');
}

describe('site storage the browser refuses', () => {
  const storage = guardedStorage(refusedAccess);

  it('reads the language as French', () => {
    expect(restoredLanguage(storage)).toBe('fr');
  });

  it('reads an empty offline queue', () => {
    expect(restoredConnection(storage)).toBe(ONLINE);
  });

  it('accepts writes without throwing', () => {
    expect(() => saveLanguage('en', storage)).not.toThrow();
    expect(() => saveConnection(ONLINE, storage)).not.toThrow();
  });

  it('hands back the real storage when the browser allows it', () => {
    const real = { getItem: () => 'en', setItem: () => {}, removeItem: () => {} };

    expect(guardedStorage(() => real)).toBe(real);
  });
});
