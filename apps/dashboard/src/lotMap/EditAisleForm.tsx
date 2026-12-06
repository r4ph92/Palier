import type { DashboardMapLevel } from '@palier/shared-types';
import { ErrorNotice } from '../components/ErrorNotice.tsx';
import { fieldBinder } from '../forms/fieldBinder.ts';
import { TextField } from '../forms/TextField.tsx';
import { interpolate } from '../i18n/interpolate.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';
import { draftAisleOf } from './aisleFormValues.ts';
import { closesOnEscape } from './closesOnEscape.ts';
import { EditFormActions } from './EditFormActions.tsx';
import { EditFormTitle } from './EditFormTitle.tsx';
import { PlanPreview } from './PlanPreview.tsx';
import { RectangleFields } from './RectangleFields.tsx';
import { useEditAisleForm, type EditAisleTarget } from './useEditAisleForm.ts';
import { useMapLimitValues } from './useMapLimitValues.ts';

interface EditAisleFormProps extends EditAisleTarget {
  readonly level: DashboardMapLevel;
  readonly onCancel: () => void;
}

// The plan draws the level without the saved aisle, and the aisle as typed dashed over it.
export function EditAisleForm({ level, onCancel, ...target }: EditAisleFormProps) {
  const { text, language } = useLanguage();
  const form = useEditAisleForm(target);
  const limits = useMapLimitValues();
  const prefix = `aisle-edit-${target.aisle.id}`;
  const field = fieldBinder(form, prefix, limits);
  const others = level.aisles.filter(({ id }) => id !== target.aisle.id);
  const values = { code: target.aisle.code, minor: String(target.aisle.beaconMinor) };
  return (
    <form className="form" noValidate aria-busy={form.submitting} aria-labelledby={`${prefix}-title`} onSubmit={(event) => void form.submit(event)} onKeyDown={(event) => closesOnEscape(event, onCancel)}>
      <EditFormTitle id={`${prefix}-title`} title={interpolate(text.map.edit.aisleTitle, values)} />
      <p className="lead">{interpolate(text.map.edit.aisleHelp, values)}</p>
      {form.summary === null ? null : <ErrorNotice key={form.attempt} code={form.summary} values={limits} takesFocus />}
      <TextField {...field('code')} label={text.map.aisleCodeLabel} hint={text.map.aisleCodeHint} />
      <RectangleFields field={field} hintId={`${prefix}-rectangle-hint`} limits={limits} />
      <PlanPreview levelCode={level.code} aisles={others} draft={draftAisleOf(form.values, language, text.map.unnamedAisle)} draftNote={text.map.edit.planDraft} />
      <EditFormActions submitting={form.submitting} onCancel={onCancel} />
    </form>
  );
}
