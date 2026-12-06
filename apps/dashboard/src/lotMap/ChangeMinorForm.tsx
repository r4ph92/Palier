import type { DashboardLotMap } from '@palier/shared-types';
import { useState } from 'react';
import { ErrorNotice } from '../components/ErrorNotice.tsx';
import { fieldBinder, type BoundField } from '../forms/fieldBinder.ts';
import { SelectField } from '../forms/SelectField.tsx';
import { SubmitButton } from '../forms/SubmitButton.tsx';
import { TextField } from '../forms/TextField.tsx';
import { interpolate } from '../i18n/interpolate.ts';
import { useText } from '../i18n/LanguageContext.tsx';
import { useChangeMinorForm, type ChangeMinorTarget } from './useChangeMinorForm.ts';
import { useMapLimitValues } from './useMapLimitValues.ts';

interface ChangedMinor {
  readonly aisleCode: string;
  readonly beaconMinor: number;
}

interface ChangeMinorFormProps {
  readonly map: DashboardLotMap;
  readonly onSaved: (map: DashboardLotMap) => void;
  readonly onStale: () => Promise<boolean>;
}

interface MinorChoice {
  readonly aisleId: string;
  readonly aisleCode: string;
  readonly label: string;
}

// The exit lane is left out: its minor stays 0, the one every lot's exit answers.
function useMinorChoices(map: DashboardLotMap): readonly MinorChoice[] {
  const text = useText();
  return map.levels.flatMap((level) =>
    level.aisles
      .filter(({ isExitLane }) => !isExitLane)
      .map((aisle) => ({ aisleId: aisle.id, aisleCode: aisle.code, label: interpolate(text.aisleMinor.aisleOption, { level: level.code, aisle: aisle.code, minor: String(aisle.beaconMinor) }) })),
  );
}

// Under the beacon table: the technician reprograms the beacon after the change, so the page says with which minor.
export function ChangeMinorForm({ map, onSaved, onStale }: ChangeMinorFormProps) {
  const text = useText();
  const choices = useMinorChoices(map);
  const firstAisleId = choices[0]?.aisleId;
  const [changed, setChanged] = useState<ChangedMinor | null>(null);
  const onChanged: ChangeMinorTarget['onChanged'] = (saved, { aisleId, beaconMinor }) => {
    setChanged({ aisleCode: choices.find((choice) => choice.aisleId === aisleId)?.aisleCode ?? '', beaconMinor });
    onSaved(saved);
  };
  return (
    <section aria-labelledby="change-minor-title">
      <h3 id="change-minor-title" className="subsection-title">
        {text.aisleMinor.title}
      </h3>
      <p className="lead">{firstAisleId === undefined ? text.aisleMinor.noAisle : text.aisleMinor.intro}</p>
      {firstAisleId === undefined ? null : <ChangeMinorFields key={firstAisleId} target={{ lotId: map.lotId, firstAisleId, onChanged, onStale }} choices={choices} />}
      <ChangedNote changed={changed} />
    </section>
  );
}

// Outlined: the map page keeps its one filled button for the level form (design.md, move 5).
function ChangeMinorFields({ target, choices }: { readonly target: ChangeMinorTarget; readonly choices: readonly MinorChoice[] }) {
  const text = useText();
  const form = useChangeMinorForm(target);
  const limits = useMapLimitValues();
  const field = fieldBinder(form, 'change-minor', limits);
  return (
    <form className="form" noValidate aria-busy={form.submitting} aria-labelledby="change-minor-title" onSubmit={(event) => void form.submit(event)}>
      {form.summary === null ? null : <ErrorNotice key={form.attempt} code={form.summary} values={limits} takesFocus />}
      <AisleChoiceField field={field('aisleId')} choices={choices} />
      <TextField {...field('beaconMinor')} label={text.aisleMinor.minorLabel} hint={text.map.minorHint} inputMode="numeric" />
      <SubmitButton label={text.aisleMinor.submit} busyLabel={text.aisleMinor.submitting} busy={form.submitting} emphasis="secondary" />
    </form>
  );
}

function AisleChoiceField({ field, choices }: { readonly field: BoundField; readonly choices: readonly MinorChoice[] }) {
  const text = useText();
  const options = choices.map(({ aisleId, label }) => ({ value: aisleId, label }));
  return <SelectField field={field} label={text.aisleMinor.aisleLabel} options={options} />;
}

// Mounted with the form and empty until a change is saved, so the reminder is announced.
function ChangedNote({ changed }: { readonly changed: ChangedMinor | null }) {
  const text = useText();
  return <p role="status">{changed === null ? null : interpolate(text.aisleMinor.changed, { aisle: changed.aisleCode, minor: String(changed.beaconMinor) })}</p>;
}
