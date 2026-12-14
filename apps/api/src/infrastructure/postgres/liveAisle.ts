import { sql, type SQL } from 'drizzle-orm';

// A retired aisle stays for its history (decision 050): every reader that maps, ranges, allocates or counts skips it.
export function liveAisle(alias: 'aisle' | 'a' | 'detected' | 'entry_aisle' = 'aisle'): SQL {
  return sql.raw(`${alias}.retired_at is null`);
}
