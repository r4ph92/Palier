import { PassType, PKPass, type OverridablePassProps } from 'passkit-generator';
import type { PassCredentials } from '../../config/walletPassSigning.ts';
import type { PassSigner } from '../../domain/walletPasses/PassSigner.ts';
import type { WalletPass } from '../../domain/walletPasses/WalletPass.ts';
import { plainIconPng, type RgbColor } from './plainIconPng.ts';
import { requireIdentifiersMatchCertificate } from './passCertificateSubject.ts';

const ORGANIZATION_NAME = 'Palier';
// docs/design.md: the signage yellow `accent` behind `onAccent` ink (10.5:1).
const ACCENT: RgbColor = { red: 245, green: 196, blue: 0 };
const ON_ACCENT = 'rgb(25, 28, 26)';
type PassCertificates = NonNullable<ConstructorParameters<typeof PKPass>[1]>;
const ICON_SIZES: Readonly<Record<string, number>> = { 'icon.png': 29, 'icon@2x.png': 58, 'icon@3x.png': 87 };

// passkit-generator stays here: the rest of the API sees only the PassSigner port.
// No webServiceURL, authenticationToken or locations: the pass never calls Palier back and is never updated (decision 061).
export class PasskitPassSigner implements PassSigner {
  readonly #credentials: PassCredentials;
  readonly #icons: Readonly<Record<string, Buffer>>;

  constructor(credentials: PassCredentials) {
    requireIdentifiersMatchCertificate(credentials);
    this.#credentials = credentials;
    this.#icons = Object.fromEntries(Object.entries(ICON_SIZES).map(([fileName, size]) => [fileName, plainIconPng(size, ACCENT)]));
  }

  sign(walletPass: WalletPass): Buffer {
    const pass = new PKPass({ ...this.#icons }, this.#certificates(), this.#props(walletPass));
    pass.types.push(genericTypeOf(walletPass));
    pass.setBarcodes({ format: 'PKBarcodeFormatQR', message: walletPass.sessionLink, messageEncoding: 'iso-8859-1', altText: walletPass.labels.linkOnBack });
    pass.setExpirationDate(walletPass.expiresAt);
    return pass.getAsBuffer();
  }

  #certificates(): PassCertificates {
    const { signerCertificate, signerKey, wwdrCertificate } = this.#credentials;
    return { signerCert: signerCertificate, signerKey, wwdr: wwdrCertificate };
  }

  #props(walletPass: WalletPass): OverridablePassProps {
    return {
      formatVersion: 1,
      passTypeIdentifier: this.#credentials.passTypeIdentifier,
      teamIdentifier: this.#credentials.teamIdentifier,
      organizationName: ORGANIZATION_NAME,
      serialNumber: walletPass.serialNumber,
      description: walletPass.description,
      sharingProhibited: true,
      backgroundColor: `rgb(${ACCENT.red}, ${ACCENT.green}, ${ACCENT.blue})`,
      foregroundColor: ON_ACCENT,
      labelColor: ON_ACCENT,
    };
  }
}

function genericTypeOf({ lotName, spotNumber, enteredAt, sessionLink, labels }: WalletPass): PassType<'generic'> {
  const generic = new PassType('generic');
  generic.primaryFields.push({ key: 'lot', value: lotName });
  generic.secondaryFields.push({ key: 'spot', label: labels.spot, value: spotNumber });
  generic.secondaryFields.push({ key: 'entered', label: labels.entered, value: enteredAt.toISOString(), dateStyle: 'PKDateStyleMedium', timeStyle: 'PKDateStyleShort' });
  generic.backFields.push({ key: 'session', label: labels.openSession, value: sessionLink, attributedValue: `<a href="${sessionLink}">${labels.openSession}</a>` });
  return generic;
}
