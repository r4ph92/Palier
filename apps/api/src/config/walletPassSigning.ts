import { readTestSignInEnabled } from './environment.ts';

// PEM texts and the identifiers Apple issued; the identifiers must match the certificate's subject (checked at startup).
export interface PassCredentials {
  readonly passTypeIdentifier: string;
  readonly teamIdentifier: string;
  readonly signerCertificate: string;
  readonly signerKey: string;
  readonly wwdrCertificate: string;
}

// none: no pass, no button; development: a certificate generated in memory at startup, which Wallet refuses; certificate: Palier's own.
export type WalletPassSigning =
  | { readonly kind: 'none' }
  | { readonly kind: 'development' }
  | { readonly kind: 'certificate'; readonly credentials: PassCredentials };

const SIGNING_SWITCH = 'WALLET_PASS_SIGNING';
const SIGNING_MODES = ['none', 'development'] as const;
const CREDENTIAL_VARIABLES: Readonly<Record<keyof PassCredentials, string>> = {
  passTypeIdentifier: 'WALLET_PASS_TYPE_ID',
  teamIdentifier: 'WALLET_TEAM_ID',
  signerCertificate: 'WALLET_PASS_CERTIFICATE',
  signerKey: 'WALLET_PASS_KEY',
  wwdrCertificate: 'WALLET_WWDR_CERTIFICATE',
};

// Like PAYMENTS_SIMULATION: development only in test environments, and refused beside real values so a lane with a certificate never signs a fake.
export function readWalletPassSigning(variables: NodeJS.ProcessEnv): WalletPassSigning {
  const mode = parseMode(variables[SIGNING_SWITCH]);
  const credentials = readCredentials(variables);
  if (mode === 'none') {
    return credentials === null ? { kind: 'none' } : { kind: 'certificate', credentials };
  }
  if (!readTestSignInEnabled(variables)) {
    throw new Error(`${SIGNING_SWITCH}=development is only allowed when NODE_ENV is development or test.`);
  }
  if (credentials !== null) {
    throw new Error(`${SIGNING_SWITCH}=development is refused while the WALLET_* certificate values are set: empty them or the switch.`);
  }
  return { kind: 'development' };
}

function parseMode(rawMode: string | undefined): (typeof SIGNING_MODES)[number] {
  if (rawMode === undefined || rawMode === '') {
    return 'none';
  }
  const mode = SIGNING_MODES.find((candidate) => candidate === rawMode);
  if (mode === undefined) {
    throw new Error(`${SIGNING_SWITCH} must be one of ${SIGNING_MODES.join(', ')}, got "${rawMode}".`);
  }
  return mode;
}

type CredentialValues = { readonly [Field in keyof PassCredentials]: string | null };

// All five or none: half a certificate would only fail at the first pass.
function readCredentials(variables: NodeJS.ProcessEnv): PassCredentials | null {
  const values: CredentialValues = {
    passTypeIdentifier: readValue(variables[CREDENTIAL_VARIABLES.passTypeIdentifier]),
    teamIdentifier: readValue(variables[CREDENTIAL_VARIABLES.teamIdentifier]),
    signerCertificate: readValue(variables[CREDENTIAL_VARIABLES.signerCertificate]),
    signerKey: readValue(variables[CREDENTIAL_VARIABLES.signerKey]),
    wwdrCertificate: readValue(variables[CREDENTIAL_VARIABLES.wwdrCertificate]),
  };
  if (isComplete(values)) {
    return values;
  }
  const missing = Object.entries(values).filter(([, value]) => value === null);
  if (missing.length === Object.keys(values).length) {
    return null;
  }
  const missingNames = missing.map(([field]) => CREDENTIAL_VARIABLES[field as keyof PassCredentials]);
  throw new Error(`Wallet pass signing needs every certificate value; missing ${missingNames.join(', ')}.`);
}

function isComplete(values: CredentialValues): values is PassCredentials {
  return Object.values(values).every((value) => value !== null);
}

// A .env line holds one line, so a PEM may come with its line breaks written as \n.
function readValue(rawValue: string | undefined): string | null {
  if (rawValue === undefined || rawValue.trim() === '') {
    return null;
  }
  return rawValue.trim().replaceAll('\\n', '\n');
}
