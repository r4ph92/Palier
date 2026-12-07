// Canada and the United States only (decision 060): 10 digits, area code and exchange starting at 2 to 9, an optional leading 1 or +1.
const NORTH_AMERICAN_NUMBER = /^1?([2-9]\d{2}[2-9]\d{6})$/;
const SEPARATORS = /[\s().-]/g;
const COUNTRY_PREFIX = '+';

// E.164 (+15145550142), or null for anything else: 12345, +33612345678, letters.
export function northAmericanPhoneNumber(rawNumber: string): string | null {
  const compact = rawNumber.replace(SEPARATORS, '');
  const digits = compact.startsWith(`${COUNTRY_PREFIX}1`) ? compact.slice(COUNTRY_PREFIX.length) : compact;
  const match = NORTH_AMERICAN_NUMBER.exec(digits);
  return match?.[1] === undefined ? null : `+1${match[1]}`;
}
