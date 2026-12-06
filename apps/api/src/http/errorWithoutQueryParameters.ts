import { DrizzleQueryError } from 'drizzle-orm/errors';

// Postgres and network fields that name the cause; "detail" is left out because Postgres writes row values into it.
const DIAGNOSTIC_FIELDS = ['code', 'constraint_name', 'table_name', 'column_name', 'schema_name', 'errno', 'syscall', 'address', 'port'] as const;

type Diagnostics = Partial<Record<(typeof DIAGNOSTIC_FIELDS)[number], unknown>>;

// Drizzle writes a failed query's parameters, a gate's QR secret among them, into its message, its stack and its params:
// the log keeps the query text, with $1 placeholders, and the whole chain of causes that explains the failure.
export function errorWithoutQueryParameters(error: Error): Error {
  const redacted = withoutParameters(error);
  return redacted === error ? error : Object.assign(redacted, diagnosticsOf(redacted));
}

function withoutParameters(error: Error): Error {
  const cause = error.cause instanceof Error ? withoutParameters(error.cause) : error.cause;
  if (error instanceof DrizzleQueryError) {
    return new FailedQueryError(error.query, cause);
  }
  return cause === error.cause ? error : rebuiltWith(error, cause);
}

function rebuiltWith(error: Error, cause: unknown): Error {
  const rebuilt = new Error(error.message, { cause });
  rebuilt.name = error.name;
  rebuilt.stack = `${error.name}: ${error.message}`;
  return rebuilt;
}

class FailedQueryError extends Error {
  readonly query: string;

  constructor(query: string, cause: unknown) {
    super(`Failed query: ${query}`, { cause });
    this.query = query;
    this.stack = `${this.name}: ${this.message}`;
  }
}

function diagnosticsOf(error: Error): Diagnostics {
  const diagnostics: Diagnostics = {};
  for (let link: unknown = error; isObject(link); link = link.cause) {
    for (const field of DIAGNOSTIC_FIELDS) {
      diagnostics[field] ??= link[field];
    }
  }
  return Object.fromEntries(Object.entries(diagnostics).filter(([, value]) => value !== undefined));
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
