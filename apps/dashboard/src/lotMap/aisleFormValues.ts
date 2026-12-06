import type { AisleRectangle } from '@palier/shared-types';
import type { AisleDraftErrors, AisleDraftField } from '@palier/shared-types/aisleDraft';
import { AISLE_RECTANGLE_KEYS, isAisleRectangle, type AisleRectangleKey } from '@palier/shared-types/aisleRectangle';
import { canonicalCodeOf } from '@palier/shared-types/displayText';
import type { DisplayedErrorCode } from '../api/DashboardApiError.ts';
import type { FieldErrorCodes, FieldValues } from '../forms/useFieldForm.ts';
import type { Language } from '../i18n/LanguageContext.tsx';
import { numberOrNaN, parseWholeNumber } from '../lotSetup/parseNumbers.ts';

export type AisleRectangleField = Extract<AisleDraftField, AisleRectangleKey>;

// A rectangle refused by the API, past the form's own rule, has no single field: it goes in the summary.
export const AISLE_CODE_FIELD_OF_CODE: Partial<Readonly<Record<DisplayedErrorCode, 'code'>>> = {
  AISLE_CODE_INVALID: 'code',
  AISLE_CODE_TAKEN: 'code',
  AISLE_CODE_RESERVED: 'code',
};

// Whole grid units only: a decimal or unreadable number becomes NaN, which the shared rule refuses on its own field.
export function rectangleOf(values: FieldValues<AisleRectangleField>, language: Language): AisleRectangle {
  const side = (key: AisleRectangleKey) => numberOrNaN(parseWholeNumber(values[key], language));
  return { x: side('x'), y: side('y'), width: side('width'), height: side('height') };
}

// Plain digits, which parseWholeNumber reads in either language.
export function rectangleValuesOf(rectangle: AisleRectangle | null): FieldValues<AisleRectangleField> {
  const side = (key: AisleRectangleKey) => (rectangle === null ? '' : String(rectangle[key]));
  return { x: side('x'), y: side('y'), width: side('width'), height: side('height') };
}

// Each side of the rectangle says its own bounds beside it: x and y may be 0, a width or a height may not.
const RECTANGLE_SIDE_ERROR: Readonly<Record<AisleRectangleKey, DisplayedErrorCode>> = {
  x: 'GRID_POSITION_INVALID',
  y: 'GRID_POSITION_INVALID',
  width: 'GRID_LENGTH_INVALID',
  height: 'GRID_LENGTH_INVALID',
};

export function shownErrorsOf(errors: AisleDraftErrors): FieldErrorCodes<AisleDraftField> {
  const shown: Partial<Record<AisleDraftField, DisplayedErrorCode>> = { ...errors };
  for (const side of AISLE_RECTANGLE_KEYS.filter((key) => errors[key] !== undefined)) {
    shown[side] = RECTANGLE_SIDE_ERROR[side];
  }
  return shown;
}

export interface DraftAisle {
  readonly rectangle: AisleRectangle;
  readonly label: string;
}

type DraftValues = FieldValues<AisleRectangleField | 'code'>;

// The rectangle typed so far, once the rule accepts it: the plan draws only a rectangle that could be saved.
// It carries the code typed so far, or the generic label while the code is empty.
export function draftAisleOf(values: DraftValues, language: Language, unnamedLabel: string): DraftAisle | null {
  const rectangle = rectangleOf(values, language);
  if (!isAisleRectangle(rectangle)) {
    return null;
  }
  const code = canonicalCodeOf(values.code);
  return { rectangle, label: code === '' ? unnamedLabel : code };
}
