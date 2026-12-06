import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOT_NAME_BLANK_CHARACTERS, LOT_NAME_BLANK_CODE_POINTS } from '../../src/infrastructure/postgres/lotNameBlankCharacters.ts';

const migration = readFileSync(new URL('../../drizzle/0052_lot_name_not_blank_unicode.sql', import.meta.url), 'utf8');

const everyBlankJavaScriptTrims = Array.from({ length: 0x10000 }, (_, codePoint) => codePoint).filter(
  (codePoint) => String.fromCodePoint(codePoint).trim() === '',
);

describe('migration 0052, lot name made of Unicode blanks', () => {
  it('replaces the constraint with a btrim that carries the explicit character set', () => {
    expect(migration).toContain('DROP CONSTRAINT "parking_lot_name_not_blank"');
    expect(migration).toContain(`ADD CONSTRAINT "parking_lot_name_not_blank" CHECK (btrim("parking_lot"."name", ${LOT_NAME_BLANK_CHARACTERS}) <> '')`);
  });

  it('does not rely on [[:space:]], which misses U+00A0 on en_US.utf8', () => {
    expect(migration).not.toContain('[[:space:]]');
  });

  it.each([
    ['tab', 0x0009],
    ['line feed', 0x000a],
    ['carriage return', 0x000d],
    ['no-break space', 0x00a0],
    ['narrow no-break space', 0x202f],
    ['ideographic space', 0x3000],
    ['zero width no-break space', 0xfeff],
  ])('lists %s among the characters stripped', (_name, codePoint) => {
    expect(LOT_NAME_BLANK_CODE_POINTS).toContain(codePoint);
  });

  it('strips exactly the characters JavaScript trim() strips, so the database matches the domain', () => {
    expect([...LOT_NAME_BLANK_CODE_POINTS].sort((a, b) => a - b)).toEqual(everyBlankJavaScriptTrims);
  });

  it('writes each character as a 6-digit Unicode escape', () => {
    expect(LOT_NAME_BLANK_CHARACTERS).toMatch(/^U&'(\\\+[0-9a-f]{6})+'$/);
  });
});
