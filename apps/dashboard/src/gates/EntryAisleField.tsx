import type { DashboardGate } from '@palier/shared-types';
import type { SelectOption } from '../forms/SelectField.tsx';
import { SelectField } from '../forms/SelectField.tsx';
import { interpolate } from '../i18n/interpolate.ts';
import { useText } from '../i18n/LanguageContext.tsx';
import type { EntryAisleChoice } from './entryAisleChoices.ts';
import type { GateItemContext } from './GateItem.tsx';
import { NO_ENTRY_AISLE, useEntryAisleChange } from './useEntryAisleChange.ts';

interface EntryAisleFieldProps {
  readonly gate: DashboardGate;
  readonly context: GateItemContext;
}

// Entry gates only: the aisle the driver's guide starts from until the first beacon is heard.
export function EntryAisleField({ gate, context }: EntryAisleFieldProps) {
  const { gates: text } = useText();
  const { value, busy, change } = useEntryAisleChange(gate, context);
  const field = { id: `gate-${gate.id}-entry-aisle`, value, onChange: change, error: undefined, messageValues: {} };
  return (
    <div className="gate-entry-aisle" aria-busy={busy}>
      <SelectField field={field} label={text.entryAisleLabel} options={useEntryAisleOptions(context.entryAisles)} hint={busy ? text.saving : text.entryAisleHint} />
    </div>
  );
}

function useEntryAisleOptions(aisles: readonly EntryAisleChoice[]): SelectOption[] {
  const { gates: text } = useText();
  const aisleOptions = aisles.map(({ id, code, levelCode }) => ({ value: id, label: interpolate(text.entryAisleOption, { aisle: code, level: levelCode }) }));
  return [{ value: NO_ENTRY_AISLE, label: text.noEntryAisle }, ...aisleOptions];
}
