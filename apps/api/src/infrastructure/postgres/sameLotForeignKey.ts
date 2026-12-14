import { type AnyPgColumn, foreignKey } from 'drizzle-orm/pg-core';

interface SameLotTarget {
  readonly id: AnyPgColumn;
  readonly lotId: AnyPgColumn;
}

// The referenced row must belong to the referencing row's own lot, which a plain foreign key on the id alone would not check.
export function sameLotForeignKey(name: string, columns: [AnyPgColumn, AnyPgColumn], target: SameLotTarget) {
  return foreignKey({ name, columns, foreignColumns: [target.id, target.lotId] });
}
