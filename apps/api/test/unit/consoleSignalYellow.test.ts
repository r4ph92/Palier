import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const stylesheet = readFileSync(new URL('../../src/http/demo/console.css', import.meta.url), 'utf8');
const outsideRoot = stylesheet.replace(/:root\s*\{[^}]*\}/g, '').replace(/@media[^{]*\{\s*\{?[^}]*\}\s*\}/g, '');

function tokenValues(name: string): string[] {
  return [...stylesheet.matchAll(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'gi'))].map((match) => match[1] ?? '');
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  const [red, green, blue] = channels.map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
}

function contrast(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

describe('console signal yellow', () => {
  it('defines accent and on-accent once, with the same value in dark', () => {
    expect(tokenValues('accent')).toEqual(['#f5c400']);
    expect(tokenValues('on-accent')).toEqual(['#191c1a']);
  });

  it('uses the literal values only inside :root', () => {
    expect(outsideRoot).not.toMatch(/#f5c400|#191c1a/i);
  });

  it('draws the title bar and the main button from the tokens', () => {
    expect(stylesheet).toMatch(/h1::after\s*\{[^}]*width: 56px;[^}]*height: 6px;[^}]*var\(--accent\)/);
    expect(stylesheet).toMatch(/\.loop-primary[^{]*\{[^}]*3px solid var\(--on-accent\);[^}]*var\(--accent\);[^}]*var\(--on-accent\)/);
  });

  it('keeps the label on yellow at 4.5:1 and the ring at 3:1 from the yellow and the dark page', () => {
    expect(contrast('#191c1a', '#f5c400')).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#e7eae4', '#191c1a')).toBeGreaterThanOrEqual(3);
    expect(contrast('#e7eae4', '#121513')).toBeGreaterThanOrEqual(3);
    expect(contrast('#191c1a', '#f8f9f6')).toBeGreaterThanOrEqual(3);
  });
});
