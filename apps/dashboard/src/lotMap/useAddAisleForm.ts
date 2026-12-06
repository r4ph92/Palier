import type { DashboardLotMap } from '@palier/shared-types';
import { aisleDraftErrors, type AisleDraft, type AisleDraftField } from '@palier/shared-types/aisleDraft';
import { canonicalCodeOf } from '@palier/shared-types/displayText';
import { dashboardClient } from '../api/dashboardClient.ts';
import type { DisplayedErrorCode } from '../api/DashboardApiError.ts';
import { readFormOf, useFieldForm, type FieldForm, type FieldValues, type ReadForm } from '../forms/useFieldForm.ts';
import { useLanguage, type Language } from '../i18n/LanguageContext.tsx';
import { numberOrNaN, parseWholeNumber } from '../lotSetup/parseNumbers.ts';
import { AISLE_CODE_FIELD_OF_CODE, rectangleOf, shownErrorsOf } from './aisleFormValues.ts';

const EMPTY_AISLE: FieldValues<AisleDraftField> = { code: '', beaconMinor: '', x: '', y: '', width: '', height: '' };

const FIELD_OF_CODE: Partial<Readonly<Record<DisplayedErrorCode, AisleDraftField>>> = {
  ...AISLE_CODE_FIELD_OF_CODE,
  AISLE_MINOR_INVALID: 'beaconMinor',
  AISLE_MINOR_TAKEN: 'beaconMinor',
};

function readAisle(values: FieldValues<AisleDraftField>, language: Language): ReadForm<AisleDraftField, AisleDraft> {
  const draft = { code: canonicalCodeOf(values.code), beaconMinor: numberOrNaN(parseWholeNumber(values.beaconMinor, language)), rectangle: rectangleOf(values, language) };
  return readFormOf(draft, shownErrorsOf(aisleDraftErrors(draft)));
}

export interface AddAisleTarget {
  readonly lotId: string;
  readonly levelId: string;
  readonly onAdded: (map: DashboardLotMap, code: string) => void;
}

export function useAddAisleForm({ lotId, levelId, onAdded }: AddAisleTarget): FieldForm<AisleDraftField> {
  const { language } = useLanguage();
  const send = async (aisle: AisleDraft) => onAdded(await dashboardClient.addAisle(lotId, levelId, aisle), aisle.code);
  return useFieldForm({ initialValues: EMPTY_AISLE, read: (values) => readAisle(values, language), send, fieldOfCode: FIELD_OF_CODE, emptiesOnSuccess: true });
}
