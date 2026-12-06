import { ErrorNotice } from '../components/ErrorNotice.tsx';
import { fieldBinder } from '../forms/fieldBinder.ts';
import { TextField } from '../forms/TextField.tsx';
import { interpolate } from '../i18n/interpolate.ts';
import { useText } from '../i18n/LanguageContext.tsx';
import { closesOnEscape } from './closesOnEscape.ts';
import { EditFormActions } from './EditFormActions.tsx';
import { EditFormTitle } from './EditFormTitle.tsx';
import { useMapLimitValues } from './useMapLimitValues.ts';
import { useRenameLevelForm, type RenameLevelTarget } from './useRenameLevelForm.ts';

interface RenameLevelFormProps extends RenameLevelTarget {
  readonly onCancel: () => void;
}

export function RenameLevelForm({ onCancel, ...target }: RenameLevelFormProps) {
  const text = useText();
  const form = useRenameLevelForm(target);
  const limits = useMapLimitValues();
  const prefix = `level-rename-${target.level.id}`;
  const field = fieldBinder(form, prefix, limits);
  return (
    <form className="form" noValidate aria-busy={form.submitting} aria-labelledby={`${prefix}-title`} onSubmit={(event) => void form.submit(event)} onKeyDown={(event) => closesOnEscape(event, onCancel)}>
      <EditFormTitle id={`${prefix}-title`} title={interpolate(text.map.edit.levelTitle, { code: target.level.code })} />
      <p className="lead">{text.map.edit.levelHelp}</p>
      {form.summary === null ? null : <ErrorNotice key={form.attempt} code={form.summary} values={limits} takesFocus />}
      <TextField {...field('code')} label={text.map.levelCodeLabel} hint={text.map.levelCodeHint} />
      <EditFormActions submitting={form.submitting} onCancel={onCancel} />
    </form>
  );
}
