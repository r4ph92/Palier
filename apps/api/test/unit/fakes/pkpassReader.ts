import { createHash, verify } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import forge from 'node-forge';

const LOCAL_FILE_HEADER = 0x04034b50;
const STORED = 0;
const DEFLATED = 8;
const MESSAGE_DIGEST_OID = forge.pki.oids['messageDigest'] ?? '1.2.840.113549.1.9.4';

// The files of a .pkpass, which is a zip archive, read from its local file headers.
export function readPkpass(archive: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  let offset = 0;
  while (offset + 4 <= archive.length && archive.readUInt32LE(offset) === LOCAL_FILE_HEADER) {
    const method = archive.readUInt16LE(offset + 8);
    const compressedSize = archive.readUInt32LE(offset + 18);
    const nameLength = archive.readUInt16LE(offset + 26);
    const extraLength = archive.readUInt16LE(offset + 28);
    const name = archive.subarray(offset + 30, offset + 30 + nameLength).toString('utf8');
    const dataStart = offset + 30 + nameLength + extraLength;
    const data = archive.subarray(dataStart, dataStart + compressedSize);
    files.set(name, method === DEFLATED ? inflateRawSync(data) : expectStored(method, data));
    offset = dataStart + compressedSize;
  }
  return files;
}

function expectStored(method: number, data: Buffer): Buffer {
  if (method !== STORED) {
    throw new Error(`Unexpected zip method ${method}.`);
  }
  return data;
}

export function passJsonOf(files: Map<string, Buffer>): Record<string, unknown> {
  return JSON.parse(String(files.get('pass.json'))) as Record<string, unknown>;
}

// Every file but the manifest and the signature, each with the SHA-1 Wallet checks it against.
export function unlistedOrAlteredFiles(files: Map<string, Buffer>): string[] {
  const manifest = JSON.parse(String(files.get('manifest.json'))) as Record<string, string>;
  const contents = [...files.keys()].filter((name) => name !== 'manifest.json' && name !== 'signature');
  const altered = contents.filter((name) => manifest[name] !== createHash('sha1').update(files.get(name) ?? '').digest('hex'));
  const extra = Object.keys(manifest).filter((name) => !files.has(name));
  return [...altered, ...extra];
}

// RFC 2315: the signer signs the DER of its authenticated attributes, one of which is the manifest's digest.
export function signatureVerifies(files: Map<string, Buffer>, signerCertificatePem: string): boolean {
  const signedData = forge.asn1.fromDer(String(files.get('signature')?.toString('binary'))).value[1] as forge.asn1.Asn1;
  const signedDataFields = (signedData.value as forge.asn1.Asn1[])[0]?.value as forge.asn1.Asn1[];
  const signerInfo = (signedDataFields.at(-1)?.value as forge.asn1.Asn1[])[0]?.value as forge.asn1.Asn1[];
  const attributes = signerInfo.find((node) => node.tagClass === forge.asn1.Class.CONTEXT_SPECIFIC && node.type === 0);
  const signature = signerInfo.at(-1);
  if (attributes === undefined || signature === undefined) {
    return false;
  }
  const manifestDigest = createHash('sha1').update(files.get('manifest.json') ?? '').digest('binary');
  if (messageDigestOf(attributes) !== manifestDigest) {
    return false;
  }
  const signedAttributes = forge.asn1.create(forge.asn1.Class.UNIVERSAL, forge.asn1.Type.SET, true, attributes.value as forge.asn1.Asn1[]);
  const signedBytes = Buffer.from(forge.asn1.toDer(signedAttributes).getBytes(), 'binary');
  return verify('sha1', signedBytes, signerCertificatePem, Buffer.from(String(signature.value), 'binary'));
}

function messageDigestOf(attributes: forge.asn1.Asn1): string | undefined {
  const attribute = (attributes.value as forge.asn1.Asn1[]).find((node) => {
    const [type] = node.value as forge.asn1.Asn1[];
    return type !== undefined && forge.asn1.derToOid(String(type.value)) === MESSAGE_DIGEST_OID;
  });
  const [, values] = (attribute?.value ?? []) as forge.asn1.Asn1[];
  return (values?.value as forge.asn1.Asn1[] | undefined)?.[0]?.value as string | undefined;
}
