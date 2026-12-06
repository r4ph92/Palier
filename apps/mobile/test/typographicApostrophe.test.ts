import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const I18N_DIRECTORY = join(__dirname, '../src/i18n');
const STRAIGHT_APOSTROPHE = "'";

type Dictionary = { [key: string]: string | Dictionary };

function isDictionary(value: unknown): value is Dictionary {
  return typeof value === 'object' && value !== null;
}

function straightApostropheKeys(dictionary: Dictionary, path: string): string[] {
  return Object.entries(dictionary).flatMap(([key, value]) => {
    const keyPath = `${path}.${key}`;
    if (isDictionary(value)) return straightApostropheKeys(value, keyPath);
    return value.includes(STRAIGHT_APOSTROPHE) ? [keyPath] : [];
  });
}

function offendingKeys(): string[] {
  return readdirSync(I18N_DIRECTORY)
    .filter((file) => /(Fr|En|^fr|^en)\.ts$/.test(file))
    .flatMap((file) => {
      const exported = require(join(I18N_DIRECTORY, file)) as Record<string, unknown>;
      return Object.values(exported)
        .filter(isDictionary)
        .flatMap((dictionary) => straightApostropheKeys(dictionary, file));
    });
}

describe('typographic apostrophe in app texts (story #222)', () => {
  it('has no straight apostrophe in any French or English text', () => {
    expect(offendingKeys()).toEqual([]);
  });
});
