import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findForbiddenTextUnder } from './findForbiddenText.ts';

// On EAS the hook runs for every profile; only the production build embeds a release bundle worth checking.
function skippedOnThisProfile(): boolean {
  const onlyProfile = process.argv[2];
  return onlyProfile !== undefined && process.env.EAS_BUILD_PROFILE !== onlyProfile;
}

async function main(): Promise<void> {
  if (skippedOnThisProfile()) {
    console.log(`Vérifier l'export de production : ignoré (profil ${process.env.EAS_BUILD_PROFILE ?? 'local'}).`);
    return;
  }
  const outputFolder = mkdtempSync(join(tmpdir(), 'palier-export-'));
  try {
    execFileSync('npx', ['expo', 'export', '--platform', 'ios', '--output-dir', outputFolder], { stdio: 'inherit' });
    const findings = await findForbiddenTextUnder(outputFolder);
    findings.forEach(({ file, text }) => console.error(`Connexion de test dans le bundle de production : « ${text} » dans ${file}`));
    if (findings.length > 0) process.exit(1);
    console.log("Vérifier l'export de production : aucune connexion de test dans le bundle.");
  } finally {
    rmSync(outputFolder, { recursive: true, force: true });
  }
}

await main();
