import type { DashboardMapLevel } from '@palier/shared-types';
import { StableLabel } from '../components/StableLabel.tsx';
import type { Dictionary } from '../i18n/fr.ts';
import { interpolate } from '../i18n/interpolate.ts';
import { interpolateKeepingValuesWhole } from '../i18n/interpolateKeepingValuesWhole.tsx';
import { useLanguage, useText, type Language } from '../i18n/LanguageContext.tsx';
import { pluralFormOf, pluralOf } from '../i18n/plural.ts';
import { closesOnEscape } from './closesOnEscape.ts';
import { levelRemovalSummaryOf, type LevelRemovalSummary } from './levelRemovalSummary.ts';
import type { LevelRemoval } from './useLevelRemoval.ts';
import { useFocusWhen } from './useFocusWhen.ts';

export function renameButtonIdOf(levelId: string): string {
  return `level-${levelId}-rename`;
}

interface LevelActionProps {
  readonly level: DashboardMapLevel;
  readonly removal: LevelRemoval;
}

export function RenameLevelButton({ level, onRename }: { readonly level: DashboardMapLevel; readonly onRename: (levelId: string) => void }) {
  const text = useText().map.edit.renameLevel;
  return (
    <button type="button" id={renameButtonIdOf(level.id)} className="text-button" aria-label={interpolate(text.name, { code: level.code })} onClick={() => onRename(level.id)}>
      {text.shown}
    </button>
  );
}

export function RemoveLevelButton({ level, removal }: LevelActionProps) {
  const text = useText().levelRemoval;
  const removeRef = useFocusWhen<HTMLButtonElement>(removal.cancelledId === level.id);
  return (
    <button type="button" ref={removeRef} className="text-button" aria-label={interpolate(text.remove.name, { code: level.code })} onClick={() => removal.ask(level)}>
      {text.remove.shown}
    </button>
  );
}

// Names the level, its aisles, their spots and where the exit lane goes; the confirm button takes focus, Escape cancels like the cancel button.
export function RemoveLevelConfirmation({ level, levels, removal }: LevelActionProps & { readonly levels: readonly DashboardMapLevel[] }) {
  const { text, language } = useLanguage();
  const confirmRef = useFocusWhen<HTMLButtonElement>(true);
  const values = { code: level.code };
  const { levelRemoval: words } = text;
  return (
    <span className="row-actions delete-question level-question" onKeyDown={(event) => closesOnEscape(event, removal.cancel)}>
      <span>
        {interpolateKeepingValuesWhole(words.question, values)} {goingTextOf(levelRemovalSummaryOf(level, levels), text, language)}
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

function goingTextOf({ aisleCodes, spotCount, exitLane }: LevelRemovalSummary, text: Dictionary, language: Language): string {
  const words = text.levelRemoval;
  const spots = pluralOf(words.spots, spotCount, language);
  const aisles = aisleCodes.length === 0 ? words.noAisles : interpolate(pluralFormOf(words.aislesGoing, aisleCodes.length, language), { aisles: aisleCodes.join(', '), spots });
  switch (exitLane.kind) {
    case 'stays':
      return aisles;
    case 'moves':
      return `${aisles} ${interpolate(words.exitLaneMoves, { code: exitLane.toLevel })}`;
    case 'goes':
      return `${aisles} ${words.exitLaneGoes}`;
  }
}
