import { describe, expect, it } from 'vitest';
import { composeWalletPasses } from '../../src/composeWalletPasses.ts';
import { readWalletPassSigning } from '../../src/config/walletPassSigning.ts';
import { PasskitPassSigner } from '../../src/infrastructure/wallet/PasskitPassSigner.ts';
import { developmentCredentials } from './fakes/walletPassFakes.ts';

const PEM = '-----BEGIN CERTIFICATE-----\\nMIIB\\n-----END CERTIFICATE-----';
const REAL_VALUES = {
  WALLET_PASS_TYPE_ID: 'pass.ca.palier.session',
  WALLET_TEAM_ID: 'ABCDE12345',
  WALLET_PASS_CERTIFICATE: PEM,
  WALLET_PASS_KEY: PEM,
  WALLET_WWDR_CERTIFICATE: PEM,
};

// #60 (decision 061): kept like PAYMENTS_SIMULATION, and the certificate's identifiers checked at startup.
describe('readWalletPassSigning', () => {
  it.each([{}, { WALLET_PASS_SIGNING: '' }, { WALLET_PASS_SIGNING: 'none' }])('signs nothing by default (%o)', (variables) => {
    expect(readWalletPassSigning({ NODE_ENV: 'production', ...variables })).toEqual({ kind: 'none' });
  });

  it.each(['development', 'test'])('signs with the development certificate when NODE_ENV is %s', (environment) => {
    expect(readWalletPassSigning({ NODE_ENV: environment, WALLET_PASS_SIGNING: 'development' })).toEqual({ kind: 'development' });
  });

  it.each([{ NODE_ENV: 'production' }, {}])('refuses the development certificate outside development and test (%o)', (variables) => {
    expect(() => readWalletPassSigning({ ...variables, WALLET_PASS_SIGNING: 'development' })).toThrow(/only allowed/);
  });

  it('refuses the development certificate beside real values', () => {
    expect(() => readWalletPassSigning({ NODE_ENV: 'development', WALLET_PASS_SIGNING: 'development', ...REAL_VALUES })).toThrow(/refused while/);
  });

  it('refuses an unknown mode', () => {
    expect(() => readWalletPassSigning({ NODE_ENV: 'development', WALLET_PASS_SIGNING: 'apple' })).toThrow(/must be one of none, development/);
  });

  it('reads the five real values, with the line breaks of a one-line PEM', () => {
    const signing = readWalletPassSigning({ NODE_ENV: 'production', ...REAL_VALUES });

    expect(signing).toEqual({
      kind: 'certificate',
      credentials: {
        passTypeIdentifier: 'pass.ca.palier.session',
        teamIdentifier: 'ABCDE12345',
        signerCertificate: '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----',
        signerKey: '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----',
        wwdrCertificate: '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----',
      },
    });
  });

  it('names what is missing from half a certificate', () => {
    expect(() => readWalletPassSigning({ ...REAL_VALUES, WALLET_PASS_KEY: '', WALLET_WWDR_CERTIFICATE: ' ' })).toThrow(
      'Wallet pass signing needs every certificate value; missing WALLET_PASS_KEY, WALLET_WWDR_CERTIFICATE.',
    );
  });
});

describe('composeWalletPasses', () => {
  it('offers no pass without a signer', () => {
    expect(composeWalletPasses({ signing: { kind: 'none' }, webOrigin: null })).toBeNull();
  });

  it('refuses to sign without WEB_ORIGIN, which the pass link starts with', () => {
    expect(() => composeWalletPasses({ signing: { kind: 'development' }, webOrigin: null })).toThrow(/WEB_ORIGIN is required/);
  });

  it('offers the test pass with the development signer', () => {
    expect(composeWalletPasses({ signing: { kind: 'development' }, webOrigin: 'https://palier.app' })).toMatchObject({ offer: 'test', webOrigin: 'https://palier.app' });
  });

  it('offers the signed pass with a real certificate', () => {
    expect(composeWalletPasses({ signing: { kind: 'certificate', credentials: developmentCredentials() }, webOrigin: 'https://palier.app' })).toMatchObject({ offer: 'signed' });
  });
});

describe('PasskitPassSigner', () => {
  it('refuses to start when the pass type differs from the certificate', () => {
    expect(() => new PasskitPassSigner({ ...developmentCredentials(), passTypeIdentifier: 'pass.ca.palier.other' })).toThrow(/WALLET_PASS_TYPE_ID "pass.ca.palier.other" differs/);
  });

  it('refuses to start when the team differs from the certificate', () => {
    expect(() => new PasskitPassSigner({ ...developmentCredentials(), teamIdentifier: 'ZZZZZ99999' })).toThrow(/WALLET_TEAM_ID "ZZZZZ99999" differs/);
  });
});
