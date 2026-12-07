import { crc32, deflateSync } from 'node:zlib';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const BIT_DEPTH = 8;
const TRUECOLOR = 2;
const NO_FILTER = 0;
const BYTES_PER_PIXEL = 3;

export interface RgbColor {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
}

// Wallet refuses a pass without icon.png; until a designed icon exists, a square in the signage yellow is drawn at startup (decision 061).
export function plainIconPng(size: number, color: RgbColor): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.writeUInt8(BIT_DEPTH, 8);
  header.writeUInt8(TRUECOLOR, 9);
  return Buffer.concat([PNG_SIGNATURE, chunk('IHDR', header), chunk('IDAT', deflateSync(pixelRows(size, color))), chunk('IEND', Buffer.alloc(0))]);
}

function pixelRows(size: number, { red, green, blue }: RgbColor): Buffer {
  const row = Buffer.alloc(1 + size * BYTES_PER_PIXEL);
  row.writeUInt8(NO_FILTER, 0);
  for (let pixel = 0; pixel < size; pixel += 1) {
    row.set([red, green, blue], 1 + pixel * BYTES_PER_PIXEL);
  }
  return Buffer.concat(Array.from({ length: size }, () => row));
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(typeAndData), 0);
  return Buffer.concat([length, typeAndData, checksum]);
}
