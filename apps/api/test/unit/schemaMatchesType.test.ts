import { describe, it } from 'vitest';
import type { FromSchema } from 'json-schema-to-ts';
import type { AssertTrue, MutuallyAssignable, WithMutableArrays } from '../../src/http/schemas/schemaMatchesType.ts';

const schemaWithOptionalNote = {
  type: 'object',
  required: ['id'],
  additionalProperties: false,
  properties: { id: { type: 'string' }, note: { type: 'string' } },
} as const;

const schemaWithRequiredNote = {
  type: 'object',
  required: ['id', 'note'],
  additionalProperties: false,
  properties: { id: { type: 'string' }, note: { type: 'string' } },
} as const;

const schemaWithoutNote = {
  type: 'object',
  required: ['id'],
  additionalProperties: false,
  properties: { id: { type: 'string' } },
} as const;

const schemaWithTags = {
  type: 'object',
  required: ['tags'],
  additionalProperties: false,
  properties: { tags: { type: 'array', items: { type: 'string' } } },
} as const;

type WithOptionalNote = FromSchema<typeof schemaWithOptionalNote>;
type WithRequiredNote = FromSchema<typeof schemaWithRequiredNote>;
type WithoutNote = FromSchema<typeof schemaWithoutNote>;

type SharedWithOptionalNote = { readonly id: string; readonly note?: string };
type SharedWithRequiredNote = { readonly id: string; readonly note: string };
type SharedWithoutNote = { readonly id: string };
type SharedWithReadonlyTags = { readonly tags: readonly string[] };

type IdenticalShapesPass = AssertTrue<MutuallyAssignable<WithOptionalNote, SharedWithOptionalNote>>;
type ReadonlyArraysPass = AssertTrue<
  MutuallyAssignable<FromSchema<typeof schemaWithTags>, WithMutableArrays<SharedWithReadonlyTags>>
>;
// @ts-expect-error the shared type dropped an optional key the schema still has
type OptionalKeyMissingFromType = AssertTrue<MutuallyAssignable<WithOptionalNote, SharedWithoutNote>>;
// @ts-expect-error the schema dropped an optional key the shared type still has
type OptionalKeyMissingFromSchema = AssertTrue<MutuallyAssignable<WithoutNote, SharedWithOptionalNote>>;
// @ts-expect-error the key is required on one side and optional on the other
type RequiredAgainstOptional = AssertTrue<MutuallyAssignable<WithRequiredNote, SharedWithOptionalNote>>;
// @ts-expect-error the same difference, the other way round
type OptionalAgainstRequired = AssertTrue<MutuallyAssignable<WithOptionalNote, SharedWithRequiredNote>>;

describe('MutuallyAssignable', () => {
  it('is checked by the type checker, see the ts-expect-error lines above', () => {
    const checked: [
      IdenticalShapesPass,
      ReadonlyArraysPass,
      OptionalKeyMissingFromType,
      OptionalKeyMissingFromSchema,
      RequiredAgainstOptional,
      OptionalAgainstRequired,
    ] = [true, true, false, false, false, false] as never;
    void [checked, schemaWithOptionalNote, schemaWithRequiredNote, schemaWithoutNote, schemaWithTags];
  });
});
