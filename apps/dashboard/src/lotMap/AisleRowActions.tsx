import type { DashboardMapAisle } from '@palier/shared-types';
import { StableLabel } from '../components/StableLabel.tsx';
import { interpolate } from '../i18n/interpolate.ts';
import { interpolateKeepingValuesWhole } from '../i18n/interpolateKeepingValuesWhole.tsx';
import { useLanguage, useText } from '../i18n/LanguageContext.tsx';
import { pluralOf } from '../i18n/plural.ts';
import { closesOnEscape } from './closesOnEscape.ts';
import type { AisleRemoval } from './useAisleRemoval.ts';
import { useFocusWhen } from './useFocusWhen.ts';

export function editButtonIdOf(aisleId: string): string {
  return `aisle-${aisleId}-edit`;
}

export interface AisleRowActionsProps {
  readonly aisle: DashboardMapAisle;
  readonly onEdit: (aisleId: string) => void;
  readonly removal: AisleRemoval;
}

// The exit lane has no action: its code, its place and its minor 0 are the platform's.
export function AisleRowActions({ aisle, onEdit, removal }: AisleRowActionsProps) {
  if (aisle.isExitLane) {
    return null;
  }
  if (removal.confirming?.id === aisle.id) {
    return <RemoveConfirmation aisle={aisle} removal={removal} />;
  }
  return (
    <span className="row-actions">
      <EditButton aisle={aisle} onEdit={onEdit} />
      <RemoveButton aisle={aisle} removal={removal} />
    </span>
  );
}

function EditButton({ aisle, onEdit }: Pick<AisleRowActionsProps, 'aisle' | 'onEdit'>) {
  const { edit: text } = useText().map;
  return (
    <button type="button" id={editButtonIdOf(aisle.id)} className="text-button" aria-label={interpolate(text.editAisle.name, { code: aisle.code })} onClick={() => onEdit(aisle.id)}>
      {text.editAisle.shown}
    </button>
  );
}

function RemoveButton({ aisle, removal }: Pick<AisleRowActionsProps, 'aisle' | 'removal'>) {
  const text = useText().aisleRemoval;
  const removeRef = useFocusWhen<HTMLButtonElement>(removal.cancelledId === aisle.id);
  return (
    <button type="button" ref={removeRef} className="text-button" aria-label={interpolate(text.remove.name, { code: aisle.code })} onClick={() => removal.ask(aisle)}>
      {text.remove.shown}
    </button>
  );
}

// Names the aisle and the spots that go with it; the confirm button takes focus, Escape cancels like the cancel button.
function RemoveConfirmation({ aisle, removal }: Pick<AisleRowActionsProps, 'aisle' | 'removal'>) {
  const { text, language } = useLanguage();
  const confirmRef = useFocusWhen<HTMLButtonElement>(true);
  const values = { code: aisle.code };
  const { aisleRemoval: words } = text;
  return (
    <span className="row-actions delete-question" onKeyDown={(event) => closesOnEscape(event, removal.cancel)}>
      <span>
        {interpolateKeepingValuesWhole(words.question, values)} {pluralOf(words.spotsGoing, aisle.spotCount, language)}
      </span>
      <button type="button" ref={confirmRef} className="text-button" aria-label={interpolate(words.confirm.name, values)} aria-disabled={removal.removing} onClick={() => void removal.confirm()}>
        <StableLabel shown={removal.removing ? words.removing : words.confirm.shown} reserved={[words.removing, words.confirm.shown]} />
      </button>
      <button type="button" className="text-button" onClick={removal.cancel}>
        {words.cancel}
      </button>
    </span>
  );
}
