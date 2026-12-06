import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findForbiddenText, findForbiddenTextUnder } from '../scripts/findForbiddenText';

describe('finding test sign-in text in an export', () => {
  it('names each forbidden string found in a file', () => {
    const content = Buffer.from('a Connexion de test b fetch("/v1/test/sign-in") c');

    expect(findForbiddenText('index.hbc', content)).toEqual([
      { file: 'index.hbc', text: 'Connexion de test' },
      { file: 'index.hbc', text: '/v1/test/' },
    ]);
  });

  it('finds the English label', () => {
    expect(findForbiddenText('index.hbc', Buffer.from('Test sign-in'))).toEqual([{ file: 'index.hbc', text: 'Test sign-in' }]);
  });

  it('finds nothing in a clean file', () => {
    expect(findForbiddenText('index.hbc', Buffer.from('Connexion'))).toEqual([]);
  });

  it('searches nested folders and names the file', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'palier-test-'));
    mkdirSync(join(folder, '_expo', 'static'), { recursive: true });
    writeFileSync(join(folder, 'metadata.json'), '{}');
    writeFileSync(join(folder, '_expo', 'static', 'app.hbc'), 'x Test sign-in x');

    expect(await findForbiddenTextUnder(folder)).toEqual([{ file: join(folder, '_expo', 'static', 'app.hbc'), text: 'Test sign-in' }]);
  });
});
