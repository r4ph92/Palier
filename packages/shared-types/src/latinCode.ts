// An explicit list, not \p{Script=Latin}: that script holds look-alikes of Latin capitals such as "ɑ" and "Ꭺ".
const LATIN_CODE = /^[A-Za-z0-9 \-ÀÂÄÆÇÉÈÊËÎÏÔÖŒÙÛÜŸàâäæçéèêëîïôöœùûüÿ]+$/u;

// A level or aisle code is read on a sign, so only Latin letters can be told apart: "Р1" in Cyrillic would pass for "P1".
export function isLatinCode(code: string): boolean {
  return LATIN_CODE.test(code);
}
