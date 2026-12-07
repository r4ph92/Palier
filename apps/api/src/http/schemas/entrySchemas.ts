import type { EntryQuoteRequest, EntryQuoteResponse, EntryRequest, EntryResponse, EntryStatusResponse, GateCommand } from '@palier/shared-types';
import { ENTRY_SESSION_STATES } from '@palier/shared-types/entries';
import type { FromSchema } from 'json-schema-to-ts';
import type { AssertTrue, MutuallyAssignable } from './schemaMatchesType.ts';
import { uuidSchema } from './uuidSchema.ts';

// A printed QR link is under 120 characters; the cap only keeps oversized bodies away from the token parser.
export const QR_CONTENT_MAX_LENGTH = 512;

export const entryQuoteRequestSchema = {
  type: 'object',
  required: ['qrContent'],
  additionalProperties: false,
  properties: { qrContent: { type: 'string', maxLength: QR_CONTENT_MAX_LENGTH } },
} as const;

export const tariffSchema = {
  type: 'object',
  required: ['incrementCents', 'incrementMinutes', 'dailyCapCents'],
  additionalProperties: false,
  properties: { incrementCents: { type: 'integer' }, incrementMinutes: { type: 'integer' }, dailyCapCents: { type: 'integer' } },
} as const;

// The tariff stays optional to the schema so a request without it gets TARIFF_CHANGED and the current tariff, not a QR error.
export const entryRequestSchema = {
  type: 'object',
  required: ['qrContent'],
  additionalProperties: false,
  properties: { qrContent: { type: 'string', maxLength: QR_CONTENT_MAX_LENGTH }, tariff: tariffSchema },
} as const;

export const entryQuoteResponseSchema = {
  type: 'object',
  required: ['lotName', 'tariff', 'holdCents'],
  additionalProperties: false,
  properties: { lotName: { type: 'string' }, tariff: tariffSchema, holdCents: { type: 'integer' } },
} as const;

export const assignedSpotSchema = {
  type: 'object',
  required: ['number', 'levelCode', 'aisleCode'],
  additionalProperties: false,
  properties: { number: { type: 'string' }, levelCode: { type: 'string' }, aisleCode: { type: 'string' } },
} as const;

export const entryResponseSchema = {
  type: 'object',
  required: ['sessionId', 'spot', 'barrierOpened'],
  additionalProperties: false,
  properties: {
    sessionId: { type: 'string' },
    spot: assignedSpotSchema,
    barrierOpened: { type: 'boolean', const: true },
  },
} as const;

export const entryStatusResponseSchema = {
  type: 'object',
  required: ['sessionId', 'state', 'spot', 'entryConfirmedAt'],
  additionalProperties: false,
  properties: {
    sessionId: { type: 'string' },
    state: { type: 'string', enum: ENTRY_SESSION_STATES },
    spot: assignedSpotSchema,
    entryConfirmedAt: { type: ['string', 'null'] },
  },
} as const;

export const entrySessionParametersSchema = {
  type: 'object',
  required: ['sessionId'],
  properties: { sessionId: uuidSchema },
} as const;

export type EntrySessionParameters = FromSchema<typeof entrySessionParametersSchema>;

const gateCommandSchema = {
  type: 'object',
  required: ['id', 'kind', 'issuedAt', 'sequence'],
  additionalProperties: false,
  properties: { id: { type: 'string' }, kind: { type: 'string', enum: ['OPEN'] }, issuedAt: { type: 'string' }, sequence: { type: 'integer' } },
} as const;

export const gateCommandListSchema = { type: 'array', items: gateCommandSchema } as const;

export const gateCommandsQuerySchema = {
  type: 'object',
  additionalProperties: false,
  // after and afterId are the cursor before #100: named here so ajv keeps them and the route refuses them instead of ignoring them.
  properties: { afterSequence: { type: 'string' }, after: { type: 'string' }, afterId: { type: 'string' } },
} as const;

export type GateCommandsQuery = FromSchema<typeof gateCommandsQuerySchema>;

export type RequestSchemaMatchesEntryRequest = AssertTrue<MutuallyAssignable<FromSchema<typeof entryRequestSchema>, EntryRequest>>;
export type RequestSchemaMatchesEntryQuoteRequest = AssertTrue<MutuallyAssignable<FromSchema<typeof entryQuoteRequestSchema>, EntryQuoteRequest>>;
export type ResponseSchemaMatchesEntryQuoteResponse = AssertTrue<MutuallyAssignable<FromSchema<typeof entryQuoteResponseSchema>, EntryQuoteResponse>>;
export type ResponseSchemaMatchesEntryResponse = AssertTrue<MutuallyAssignable<FromSchema<typeof entryResponseSchema>, EntryResponse>>;
export type CommandSchemaMatchesGateCommand = AssertTrue<MutuallyAssignable<FromSchema<typeof gateCommandSchema>, GateCommand>>;
export type ResponseSchemaMatchesEntryStatus = AssertTrue<
  MutuallyAssignable<FromSchema<typeof entryStatusResponseSchema>, EntryStatusResponse>
>;
