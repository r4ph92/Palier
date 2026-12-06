import { DrizzleQueryError } from 'drizzle-orm/errors';
import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { serverLoggerOf } from '../../src/http/serverLogger.ts';

const QR_SECRET = 'q9Zr3-device-secret-8Tn1xLw';
const OTHER_PARAMETER = 'lot-4f2a9c17';
const QUERY = 'update gate set qr_secret = $1 where id = $2';

interface LoggedError {
  readonly type: string;
  readonly message: string;
  readonly stack: string;
  readonly query?: string;
  readonly params?: unknown;
  readonly code?: string;
  readonly constraint_name?: string;
  readonly table_name?: string;
  readonly column_name?: string;
}

function postgresError(): Error {
  return Object.assign(new Error('duplicate key value violates unique constraint "gate_qr_secret_key"'), {
    code: '23505',
    constraint_name: 'gate_qr_secret_key',
    table_name: 'gate',
    column_name: 'qr_secret',
    detail: `Key (qr_secret)=(${QR_SECRET}) already exists.`,
  });
}

function failedQuery(cause: Error): DrizzleQueryError {
  return new DrizzleQueryError(QUERY, [QR_SECRET, OTHER_PARAMETER], cause);
}

// Time, pid and hostname are dropped so a parameter cannot match inside them.
function loggedErrorOf(error: Error): { readonly err: LoggedError; readonly serialized: string } {
  const lines: string[] = [];
  const options = serverLoggerOf({ logsRequests: true, logStream: { write: (line) => lines.push(line) } });
  if (options === false) {
    throw new Error('logging is on');
  }
  pino(options, options.stream).error({ err: error }, 'request failed');
  const { err } = JSON.parse(lines.join('')) as { err: LoggedError };
  return { err, serialized: JSON.stringify(err) };
}

describe('the log line of a failed SQL query', () => {
  it('names the Postgres cause, its constraint, table and column', () => {
    const { err } = loggedErrorOf(failedQuery(postgresError()));

    expect(err).toMatchObject({ type: 'FailedQueryError', query: QUERY, code: '23505', constraint_name: 'gate_qr_secret_key', table_name: 'gate', column_name: 'qr_secret' });
    expect(err.message).toContain('violates unique constraint "gate_qr_secret_key"');
    expect(err.stack).toContain('caused by');
  });

  it('names the connection error when the database is stopped', () => {
    const refused = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:5433'), { code: 'ECONNREFUSED', errno: -61, syscall: 'connect' });

    const { err } = loggedErrorOf(failedQuery(refused));

    expect(err).toMatchObject({ code: 'ECONNREFUSED', syscall: 'connect' });
    expect(err.message).toContain('ECONNREFUSED');
  });

  it('never writes a parameter, nor the row values of the Postgres detail', () => {
    const { err, serialized } = loggedErrorOf(failedQuery(postgresError()));

    expect(serialized).not.toContain(QR_SECRET);
    expect(serialized).not.toContain(OTHER_PARAMETER);
    expect(err.params).toBeUndefined();
  });

  it('applies the same rules to a failed query nested in the cause of another error', () => {
    const wrapper = new Error('could not replace the QR secret', { cause: failedQuery(postgresError()) });

    const { err, serialized } = loggedErrorOf(wrapper);

    expect(err).toMatchObject({ code: '23505', constraint_name: 'gate_qr_secret_key' });
    expect(err.message).toContain('could not replace the QR secret');
    expect(err.message).toContain('violates unique constraint');
    expect(serialized).not.toContain(QR_SECRET);
    expect(serialized).not.toContain(OTHER_PARAMETER);
  });
});
