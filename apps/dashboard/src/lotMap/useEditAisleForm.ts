import type { DashboardLotMap, DashboardMapAisle } from '@palier/shared-types';
import { aisleEditErrors, type AisleEdit } from '@palier/shared-types/aisleDraft';
import { canonicalCodeOf } from '@palier/shared-types/displayText';
import { dashboardClient } from '../api/dashboardClient.ts';
import { readFormOf, useFieldForm, type FieldForm, type FieldValues, type ReadForm } from '../forms/useFieldForm.ts';
import { useLanguage, type Language } from '../i18n/LanguageContext.tsx';
import { AISLE_CODE_FIELD_OF_CODE, rectangleOf, rectangleValuesOf, shownErrorsOf, type AisleRectangleField } from './aisleFormValues.ts';

export type AisleEditField = AisleRectangleField | 'code';

function readEdit(values: FieldValues<AisleEditField>, language: Language): ReadForm<AisleEditField, AisleEdit> {
  const edit = { code: canonicalCodeOf(values.code), rectangle: rectangleOf(values, language) };
  return readFormOf(edit, shownErrorsOf(aisleEditErrors(edit)));
}

export interface EditAisleTarget {
  readonly lotId: string;
  readonly aisle: DashboardMapAisle;
  readonly onSaved: (map: DashboardLotMap, code: string) => void;
}

// Opens on the aisle's saved code and rectangle; the beacon minor is not a field, so the beacons on site keep answering it.
export function useEditAisleForm({ lotId, aisle, onSaved }: EditAisleTarget): FieldForm<AisleEditField> {
  const { language } = useLanguage();
  const send = async (edit: AisleEdit) => onSaved(await dashboardClient.editAisle(lotId, aisle.id, edit), edit.code);
  const initialValues = { code: aisle.code, ...rectangleValuesOf(aisle.rectangle) };
  return useFieldForm<AisleEditField, AisleEdit>({ initialValues, read: (values) => readEdit(values, language), send, fieldOfCode: AISLE_CODE_FIELD_OF_CODE });
}
