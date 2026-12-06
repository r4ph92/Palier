import { SubmitButton } from '../forms/SubmitButton.tsx';
import { useText } from '../i18n/LanguageContext.tsx';

// Save and cancel under a level's or an aisle's edit form; Escape cancels too.
export function EditFormActions({ submitting, onCancel }: { readonly submitting: boolean; readonly onCancel: () => void }) {
  const { edit: text } = useText().map;
  return (
    <div className="actions-row">
      <SubmitButton label={text.save} busyLabel={text.saving} busy={submitting} emphasis="secondary" />
      <button type="button" className="text-button" onClick={onCancel}>
        {text.cancel}
      </button>
    </div>
  );
}
