import type { WebEntryQrRequest, WebEntryQuoteResponse, WebEntryRequest, WebEntryResponse, WebPaymentRequest, WebPaymentResponse, WebSessionResponse } from '@palier/shared-types';
import type { FromSchema } from 'json-schema-to-ts';
import { assignedSpotSchema, QR_CONTENT_MAX_LENGTH, tariffSchema } from './entrySchemas.ts';
import { exitReceiptProperties, exitReceiptRequired } from './receiptSchemas.ts';
import type { AssertTrue, MutuallyAssignable, WithMutableArrays } from './schemaMatchesType.ts';

// Stripe ids are pi_ and an alphanumeric tail; the bound keeps any other text away from Stripe and the database.
const PAYMENT_INTENT_PATTERN = '^pi_[A-Za-z0-9_]{1,200}$';
const qrContentSchema = { type: 'string', maxLength: QR_CONTENT_MAX_LENGTH } as const;

export const webEntryQrRequestSchema = {
  type: 'object',
  required: ['qrContent'],
  additionalProperties: false,
  properties: { qrContent: qrContentSchema },
} as const;

export const webPaymentRequestSchema = {
  type: 'object',
  required: ['qrContent'],
  additionalProperties: false,
  properties: { qrContent: qrContentSchema, language: { type: 'string', enum: ['fr', 'en'] } },
} as const;

export const webEntryRequestSchema = {
  type: 'object',
  required: ['qrContent', 'paymentIntentId'],
  additionalProperties: false,
  properties: { qrContent: qrContentSchema, paymentIntentId: { type: 'string', pattern: PAYMENT_INTENT_PATTERN } },
} as const;

const webCheckoutSchema = {
  oneOf: [
    {
      type: 'object',
      required: ['kind', 'publishableKey'],
      additionalProperties: false,
      properties: { kind: { type: 'string', const: 'stripe' }, publishableKey: { type: 'string' } },
    },
    { type: 'object', required: ['kind'], additionalProperties: false, properties: { kind: { type: 'string', const: 'simulated' } } },
  ],
} as const;

export const webEntryQuoteResponseSchema = {
  type: 'object',
  required: ['lotName', 'freeSpotCount', 'tariff', 'holdCents', 'checkout', 'openSessionHere'],
  additionalProperties: false,
  properties: {
    lotName: { type: 'string' },
    freeSpotCount: { type: 'integer' },
    tariff: tariffSchema,
    holdCents: { type: 'integer' },
    checkout: webCheckoutSchema,
    openSessionHere: { type: 'boolean' },
  },
} as const;

export const webPaymentResponseSchema = {
  type: 'object',
  required: ['paymentIntentId', 'clientSecret'],
  additionalProperties: false,
  properties: { paymentIntentId: { type: 'string' }, clientSecret: { type: ['string', 'null'] } },
} as const;

export const webEntryResponseSchema = {
  type: 'object',
  required: ['spot', 'barrierOpened'],
  additionalProperties: false,
  properties: { spot: assignedSpotSchema, barrierOpened: { type: 'boolean', const: true } },
} as const;

const webOpenSessionSchema = {
  type: 'object',
  required: ['kind', 'lotName', 'spot', 'enteredAt', 'elapsedMinutes', 'amountCents', 'dailyCapCents'],
  additionalProperties: false,
  properties: {
    kind: { type: 'string', const: 'open' },
    lotName: { type: 'string' },
    spot: assignedSpotSchema,
    enteredAt: { type: 'string' },
    elapsedMinutes: { type: 'integer' },
    amountCents: { type: 'integer' },
    dailyCapCents: { type: 'integer' },
  },
} as const;

const webSessionReceiptSchema = {
  type: 'object',
  required: ['kind', 'lotName', 'enteredAt', 'cardLast4', ...exitReceiptRequired],
  additionalProperties: false,
  properties: {
    kind: { type: 'string', const: 'receipt' },
    lotName: { type: 'string' },
    enteredAt: { type: 'string' },
    cardLast4: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    ...exitReceiptProperties,
  },
} as const;

const webEndedSessionSchema = {
  type: 'object',
  required: ['kind', 'lotName'],
  additionalProperties: false,
  properties: { kind: { type: 'string', const: 'ended' }, lotName: { type: 'string' } },
} as const;

const webPendingReceiptSchema = {
  type: 'object',
  required: ['kind', 'lotName'],
  additionalProperties: false,
  properties: { kind: { type: 'string', const: 'receipt-pending' }, lotName: { type: 'string' } },
} as const;

export const webSessionResponseSchema = {
  type: 'object',
  required: ['session', 'textLink', 'walletPass'],
  additionalProperties: false,
  properties: {
    session: { oneOf: [webOpenSessionSchema, webSessionReceiptSchema, webEndedSessionSchema, webPendingReceiptSchema] },
    textLink: { type: 'boolean' },
    walletPass: { type: 'string', enum: ['none', 'test', 'signed'] },
  },
} as const;

export type RequestSchemaMatchesWebEntryQrRequest = AssertTrue<MutuallyAssignable<FromSchema<typeof webEntryQrRequestSchema>, WebEntryQrRequest>>;
export type RequestSchemaMatchesWebPaymentRequest = AssertTrue<MutuallyAssignable<FromSchema<typeof webPaymentRequestSchema>, WebPaymentRequest>>;
export type RequestSchemaMatchesWebEntryRequest = AssertTrue<MutuallyAssignable<FromSchema<typeof webEntryRequestSchema>, WebEntryRequest>>;
export type ResponseSchemaMatchesWebEntryQuote = AssertTrue<MutuallyAssignable<FromSchema<typeof webEntryQuoteResponseSchema>, WebEntryQuoteResponse>>;
export type ResponseSchemaMatchesWebPayment = AssertTrue<MutuallyAssignable<FromSchema<typeof webPaymentResponseSchema>, WebPaymentResponse>>;
export type ResponseSchemaMatchesWebEntry = AssertTrue<MutuallyAssignable<FromSchema<typeof webEntryResponseSchema>, WebEntryResponse>>;
export type ResponseSchemaMatchesWebSession = AssertTrue<MutuallyAssignable<FromSchema<typeof webSessionResponseSchema>, WithMutableArrays<WebSessionResponse>>>;
