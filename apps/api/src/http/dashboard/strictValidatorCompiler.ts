import buildAjvCompiler from '@fastify/ajv-compiler';
import type { FastifySchemaCompiler } from 'fastify';

// Fastify's default removeAdditional strips unknown fields, which hides a client sending more than the route knows.
const buildCompiler = buildAjvCompiler();

export const strictValidatorCompiler: FastifySchemaCompiler<unknown> = buildCompiler(
  {},
  { customOptions: { coerceTypes: false, removeAdditional: false } },
);
