import type { WebSessionClaimRequest, WebTextLinkRequest, WebWalletPassQuery } from '@palier/shared-types';
import type { FromSchema } from 'json-schema-to-ts';
import type { AssertTrue, MutuallyAssignable } from './schemaMatchesType.ts';

// Wide enough for « +1 (514) 555-0142 »; the number's own rule is checked in the route, which answers INVALID_PHONE.
const PHONE_MAX_LENGTH = 32;
// A web token is 43 characters; findWebSession refuses any other shape without hashing it.
const TOKEN_MAX_LENGTH = 64;

export const webSessionClaimRequestSchema = {
  type: 'object',
  required: ['token'],
  additionalProperties: false,
  properties: { token: { type: 'string', maxLength: TOKEN_MAX_LENGTH } },
} as const;

export const webTextLinkRequestSchema = {
  type: 'object',
  required: ['phone', 'language'],
  additionalProperties: false,
  properties: { phone: { type: 'string', maxLength: PHONE_MAX_LENGTH }, language: { type: 'string', enum: ['fr', 'en'] } },
} as const;

export const webWalletPassQuerySchema = {
  type: 'object',
  required: ['language'],
  additionalProperties: false,
  properties: { language: { type: 'string', enum: ['fr', 'en'] } },
} as const;

export type RequestSchemaMatchesWebSessionClaim = AssertTrue<MutuallyAssignable<FromSchema<typeof webSessionClaimRequestSchema>, WebSessionClaimRequest>>;
export type RequestSchemaMatchesWebTextLink = AssertTrue<MutuallyAssignable<FromSchema<typeof webTextLinkRequestSchema>, WebTextLinkRequest>>;
export type RequestSchemaMatchesWebWalletPass = AssertTrue<MutuallyAssignable<FromSchema<typeof webWalletPassQuerySchema>, WebWalletPassQuery>>;
