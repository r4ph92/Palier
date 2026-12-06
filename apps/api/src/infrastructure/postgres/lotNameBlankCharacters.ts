// The characters JavaScript trim() removes, because btrim() with one argument only strips U+0020 and [[:space:]] misses U+00A0 on en_US.utf8.
export const LOT_NAME_BLANK_CODE_POINTS: readonly number[] = [
  0x0009, 0x000a, 0x000b, 0x000c, 0x000d, 0x0020, 0x00a0, 0x1680,
  0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a,
  0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff,
];

const escapes = LOT_NAME_BLANK_CODE_POINTS.map((codePoint) => `\\+${codePoint.toString(16).padStart(6, '0')}`);

export const LOT_NAME_BLANK_CHARACTERS = `U&'${escapes.join('')}'`;
