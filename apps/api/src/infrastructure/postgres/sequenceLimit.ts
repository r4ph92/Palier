import { postgresErrorOf } from './postgresError.ts';

const SEQUENCE_GENERATOR_LIMIT_EXCEEDED = '2200H';

export function isSequenceLimitExceeded(error: unknown): boolean {
  return postgresErrorOf(error)?.code === SEQUENCE_GENERATOR_LIMIT_EXCEEDED;
}
