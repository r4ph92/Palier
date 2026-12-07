import type { DashboardErrorCode } from '@palier/shared-types';
import { LEGAL_NAME_LENGTH } from '@palier/shared-types/dashboard';
import type { LotDraftErrorCode } from '@palier/shared-types/lotDraft';
import type { PricingErrorCode } from '@palier/shared-types/lotPricing';
import { AISLE_MINOR_MESSAGES, type AisleMinorRefusal } from './aisleMinorMessages.ts';
import { AISLE_REMOVAL_MESSAGES, type AisleRemovalRefusal } from './aisleRemovalMessages.ts';
import { LEVEL_REMOVAL_MESSAGES, type LevelRemovalRefusal } from './levelRemovalMessages.ts';
import { LOT_GATE_MESSAGES, type LotGateReason } from './lotGateMessages.ts';
import { LOT_MAP_MESSAGES, type LotMapReason } from './lotMapMessages.ts';
import { LOT_SPOT_MESSAGES, type LotSpotReason } from './lotSpotMessages.ts';
import { SPOT_CHECK_MESSAGES, type SpotCheckRefusalReason } from './spotCheckMessages.ts';
import { LOT_SETUP_MESSAGES } from './lotSetupMessages.ts';
import { PUBLICATION_MESSAGES, type PublicationReason } from '../publication/publicationMessages.ts';

export type DashboardRefusalReason =
  | Extract<DashboardErrorCode, 'LEGAL_NAME_INVALID' | 'OPERATOR_EXISTS' | 'NO_OPERATOR' | 'LOT_NOT_FOUND' | 'OPERATOR_NOT_FOUND' | 'STRIPE_UNAVAILABLE' | 'SESSION_NOT_FOUND' | 'BEACON_MAJORS_EXHAUSTED'>
  | LotDraftErrorCode
  | PricingErrorCode
  | LotMapReason
  | AisleMinorRefusal
  | AisleRemovalRefusal
  | LevelRemovalRefusal
  | LotSpotReason
  | SpotCheckRefusalReason
  | LotGateReason
  | PublicationReason;

const MESSAGES: Readonly<Record<DashboardRefusalReason, string>> = {
  LEGAL_NAME_INVALID: `The legal name must be ${LEGAL_NAME_LENGTH.minimum} to ${LEGAL_NAME_LENGTH.maximum} characters, with no invisible characters.`,
  OPERATOR_EXISTS: 'You already belong to an operator.',
  NO_OPERATOR: 'Create your operator first.',
  LOT_NOT_FOUND: 'No such lot.',
  OPERATOR_NOT_FOUND: 'No such operator.',
  STRIPE_UNAVAILABLE: 'Stripe is unavailable right now.',
  SESSION_NOT_FOUND: 'No such session.',
  BEACON_MAJORS_EXHAUSTED: 'Lot creation is temporarily unavailable.',
  ...LOT_SETUP_MESSAGES,
  ...LOT_MAP_MESSAGES,
  ...AISLE_MINOR_MESSAGES,
  ...AISLE_REMOVAL_MESSAGES,
  ...LEVEL_REMOVAL_MESSAGES,
  ...LOT_SPOT_MESSAGES,
  ...SPOT_CHECK_MESSAGES,
  ...LOT_GATE_MESSAGES,
  ...PUBLICATION_MESSAGES,
};

export class DashboardRefusedError extends Error {
  readonly reason: DashboardRefusalReason;
  // Fills the dashboard's sentence for the reason, like the number of SPOT_NUMBER_TAKEN; empty for most reasons.
  readonly values: Readonly<Record<string, string>>;

  constructor(reason: DashboardRefusalReason, values: Readonly<Record<string, string>> = {}) {
    super(MESSAGES[reason]);
    this.name = 'DashboardRefusedError';
    this.reason = reason;
    this.values = values;
  }
}
