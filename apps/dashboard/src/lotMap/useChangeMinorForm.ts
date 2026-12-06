import type { DashboardLotMap } from '@palier/shared-types';
import { aisleMinorErrors, type AisleMinorChange } from '@palier/shared-types/aisleMinor';
import { dashboardClient } from '../api/dashboardClient.ts';
import type { DisplayedErrorCode } from '../api/DashboardApiError.ts';
import { readFormOf, useFieldForm, type FieldForm, type FieldValues, type ReadForm } from '../forms/useFieldForm.ts';
import { useLanguage, type Language } from '../i18n/LanguageContext.tsx';
import { numberOrNaN, parseWholeNumber } from '../lotSetup/parseNumbers.ts';

export type ChangeMinorField = 'aisleId' | 'beaconMinor';

export interface MinorChangeRequest extends AisleMinorChange {
  readonly aisleId: string;
}

const FIELD_OF_CODE: Partial<Readonly<Record<DisplayedErrorCode, ChangeMinorField>>> = {
  AISLE_MINOR_INVALID: 'beaconMinor',
  AISLE_MINOR_TAKEN: 'beaconMinor',
};

function readChange(values: FieldValues<ChangeMinorField>, language: Language): ReadForm<ChangeMinorField, MinorChangeRequest> {
  const change = { aisleId: values.aisleId, beaconMinor: numberOrNaN(parseWholeNumber(values.beaconMinor, language)) };
  return readFormOf(change, aisleMinorErrors(change));
}

export interface ChangeMinorTarget {
  readonly lotId: string;
  // The aisle the picker shows first; the form is mounted again when it changes.
  readonly firstAisleId: string;
  readonly onChanged: (map: DashboardLotMap, change: MinorChangeRequest) => void;
  // Reads the map again when the aisle is gone, since the refusal's sentence says the map was reloaded.
  readonly onStale: () => Promise<boolean>;
}

export function useChangeMinorForm({ lotId, firstAisleId, onChanged, onStale }: ChangeMinorTarget): FieldForm<ChangeMinorField> {
  const { language } = useLanguage();
  const send = async (change: MinorChangeRequest) => onChanged(await dashboardClient.changeAisleMinor(lotId, change.aisleId, { beaconMinor: change.beaconMinor }), change);
  return useFieldForm({
    initialValues: { aisleId: firstAisleId, beaconMinor: '' },
    read: (values) => readChange(values, language),
    send,
    fieldOfCode: FIELD_OF_CODE,
    staleData: { refreshOn: (code) => (code === 'AISLE_NOT_FOUND' ? onStale() : null), reloadFailedCode: 'SPOT_RELOAD_FAILED' },
  });
}
