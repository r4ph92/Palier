import type { DashboardMapLevel } from '@palier/shared-types';
import { ErrorNotice } from '../components/ErrorNotice.tsx';
import { fieldBinder } from '../forms/fieldBinder.ts';
import { SubmitButton } from '../forms/SubmitButton.tsx';
import { TextField } from '../forms/TextField.tsx';
import { useLanguage, useText } from '../i18n/LanguageContext.tsx';
import { draftAisleOf } from './aisleFormValues.ts';
import { PlanPreview } from './PlanPreview.tsx';
import { RectangleFields } from './RectangleFields.tsx';
import { useAddAisleForm, type AddAisleTarget } from './useAddAisleForm.ts';
import { useMapLimitValues } from './useMapLimitValues.ts';

interface AddAisleFormProps extends Omit<AddAisleTarget, 'levelId'> {
  readonly level: DashboardMapLevel;
}

export function AddAisleForm({ lotId, level, onAdded }: AddAisleFormProps) {
  const text = useText();
  const { language } = useLanguage();
  const form = useAddAisleForm({ lotId, levelId: level.id, onAdded });
  const limits = useMapLimitValues();
  const field = fieldBinder(form, `aisle-${level.id}`, limits);
  const draft = draftAisleOf(form.values, language, text.map.unnamedAisle);
  return (
    <form className="form" noValidate aria-busy={form.submitting} onSubmit={(event) => void form.submit(event)}>
      {form.summary === null ? null : <ErrorNotice key={form.attempt} code={form.summary} values={limits} takesFocus />}
      <TextField {...field('code')} label={text.map.aisleCodeLabel} hint={text.map.aisleCodeHint} />
      <TextField {...field('beaconMinor')} label={text.map.minorLabel} hint={text.map.minorHint} inputMode="numeric" />
      <RectangleFields field={field} hintId={`aisle-${level.id}-rectangle-hint`} limits={limits} />
      <PlanPreview levelCode={level.code} aisles={level.aisles} draft={draft} draftNote={text.map.planDraft} />
      <SubmitButton label={text.map.addAisle} busyLabel={text.map.addingAisle} busy={form.submitting} />
    </form>
  );
}
