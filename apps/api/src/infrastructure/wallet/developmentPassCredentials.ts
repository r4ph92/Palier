import { generateKeyPairSync, randomBytes } from 'node:crypto';
import forge from 'node-forge';
import type { PassCredentials } from '../../config/walletPassSigning.ts';
import { MILLISECONDS_PER_DAY } from '../../domain/time/durations.ts';

export const DEVELOPMENT_PASS_TYPE_IDENTIFIER = 'pass.ca.palier.session.development';
export const DEVELOPMENT_TEAM_IDENTIFIER = 'PALIERDEV0';
const USER_ID_OID = '0.9.2342.19200300.100.1.1';
const KEY_BITS = 2048;
const VALIDITY_DAYS = 365;
const SERIAL_NUMBER_BYTES = 16;

interface KeyPair {
  readonly privateKey: forge.pki.rsa.PrivateKey;
  readonly publicKey: forge.pki.rsa.PublicKey;
  readonly privateKeyPem: string;
}

interface Issuer {
  readonly attributes: forge.pki.CertificateField[];
  readonly privateKey: forge.pki.rsa.PrivateKey;
}

// WALLET_PASS_SIGNING=development: a stand-in WWDR authority and a Pass Type ID certificate it issued, made in memory at
// each start and never written anywhere. Same signer code as Palier's real certificate; Wallet refuses what it signs.
export function developmentPassCredentials(): PassCredentials {
  const authorityKeys = newKeyPair();
  const authorityAttributes: forge.pki.CertificateField[] = [{ shortName: 'CN', value: 'Palier development WWDR' }];
  const authority = { attributes: authorityAttributes, privateKey: authorityKeys.privateKey };
  const signerKeys = newKeyPair();
  return {
    passTypeIdentifier: DEVELOPMENT_PASS_TYPE_IDENTIFIER,
    teamIdentifier: DEVELOPMENT_TEAM_IDENTIFIER,
    signerCertificate: issueCertificate(signerAttributes(), signerKeys.publicKey, authority),
    signerKey: signerKeys.privateKeyPem,
    wwdrCertificate: issueCertificate(authorityAttributes, authorityKeys.publicKey, authority),
  };
}

function signerAttributes(): forge.pki.CertificateField[] {
  return [
    { type: USER_ID_OID, value: DEVELOPMENT_PASS_TYPE_IDENTIFIER },
    { shortName: 'CN', value: `Pass Type ID: ${DEVELOPMENT_PASS_TYPE_IDENTIFIER}` },
    { shortName: 'OU', value: DEVELOPMENT_TEAM_IDENTIFIER },
    { shortName: 'O', value: 'Palier (development)' },
  ];
}

// Node generates the keys: forge's pure JavaScript generation takes seconds at startup.
function newKeyPair(): KeyPair {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: KEY_BITS,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
  });
  return { privateKey: forge.pki.privateKeyFromPem(privateKey), publicKey: forge.pki.publicKeyFromPem(publicKey), privateKeyPem: privateKey };
}

function issueCertificate(subject: forge.pki.CertificateField[], publicKey: forge.pki.rsa.PublicKey, issuer: Issuer): string {
  const certificate = forge.pki.createCertificate();
  certificate.publicKey = publicKey;
  certificate.serialNumber = `01${randomBytes(SERIAL_NUMBER_BYTES).toString('hex')}`;
  certificate.validity.notBefore = new Date();
  certificate.validity.notAfter = new Date(Date.now() + VALIDITY_DAYS * MILLISECONDS_PER_DAY);
  certificate.setSubject(subject);
  certificate.setIssuer(issuer.attributes);
  certificate.sign(issuer.privateKey, forge.md.sha256.create());
  return forge.pki.certificateToPem(certificate);
}
