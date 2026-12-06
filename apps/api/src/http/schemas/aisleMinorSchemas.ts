import type { AisleMinorChange } from '@palier/shared-types/aisleMinor';
import type { FromSchema } from 'json-schema-to-ts';
import type { AssertTrue, MutuallyAssignable } from './schemaMatchesType.ts';

// A number, not an integer: 1.5 gets the rule's AISLE_MINOR_INVALID like 65536 does.
export const aisleMinorBodySchema = {
  type: 'object',
  required: ['beaconMinor'],
  additionalProperties: false,
  properties: { beaconMinor: { type: 'number' } },
} as const;

export type AisleMinorSchemaMatches = AssertTrue<MutuallyAssignable<FromSchema<typeof aisleMinorBodySchema>, AisleMinorChange>>;
