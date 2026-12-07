import { sql, type SQL } from 'drizzle-orm';

// A retired level stays for its retired aisles' history (decision 053): every reader that maps, counts or allocates skips it.
export function liveLevel(alias: 'level' | 'l' | 'other' = 'level'): SQL {
  return sql.raw(`${alias}.retired_at is null`);
}
