import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Same patterns as the README's manual grep: the test sign-in must not reach a production bundle.
export const FORBIDDEN_TEXT = ['Connexion de test', 'Test sign-in', '/v1/test/'];

export interface Finding {
  readonly file: string;
  readonly text: string;
}

export function findForbiddenText(file: string, content: Buffer): Finding[] {
  return FORBIDDEN_TEXT.filter((text) => content.includes(text)).map((text) => ({ file, text }));
}

async function filesUnder(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => (entry.isDirectory() ? filesUnder(join(folder, entry.name)) : [join(folder, entry.name)])));
  return nested.flat();
}

export async function findForbiddenTextUnder(folder: string): Promise<Finding[]> {
  const files = await filesUnder(folder);
  const findings = await Promise.all(files.map(async (file) => findForbiddenText(file, await readFile(file))));
  return findings.flat();
}
