import forge from 'node-forge';
import type { PassCredentials } from '../../config/walletPassSigning.ts';

// Apple's Pass Type ID certificate names the pass type in its subject's UID and the team in its OU.
const USER_ID_OID = '0.9.2342.19200300.100.1.1';
const ORGANIZATIONAL_UNIT = 'OU';

// Wallet refuses in silence a pass whose identifiers differ from its certificate's, so the server refuses to start instead.
export function requireIdentifiersMatchCertificate({ signerCertificate, passTypeIdentifier, teamIdentifier }: PassCredentials): void {
  const subject = forge.pki.certificateFromPem(signerCertificate).subject;
  const certificatePassType = subject.getField({ type: USER_ID_OID }) as forge.pki.CertificateField | null;
  const certificateTeam = subject.getField(ORGANIZATIONAL_UNIT) as forge.pki.CertificateField | null;
  if (certificatePassType?.value !== passTypeIdentifier) {
    throw new Error(`WALLET_PASS_TYPE_ID "${passTypeIdentifier}" differs from the certificate's pass type "${String(certificatePassType?.value)}".`);
  }
  if (certificateTeam?.value !== teamIdentifier) {
    throw new Error(`WALLET_TEAM_ID "${teamIdentifier}" differs from the certificate's team "${String(certificateTeam?.value)}".`);
  }
}
