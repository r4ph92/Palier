import type { DashboardLotMap, DashboardMapLevel } from '@palier/shared-types';
import { useState } from 'react';
import { ErrorNotice } from '../components/ErrorNotice.tsx';
import type { Dictionary } from '../i18n/fr.ts';
import { interpolate } from '../i18n/interpolate.ts';
import { useText } from '../i18n/LanguageContext.tsx';
import { AddLevelForm } from './AddLevelForm.tsx';
import { LevelOrderList } from './LevelOrderList.tsx';
import { renameButtonIdOf } from './LevelRowActions.tsx';
import { RenameLevelForm } from './RenameLevelForm.tsx';
import { useFocusAfterRender } from './useFocusAfterRender.ts';
import { useLevelRemoval, type LevelRemoval } from './useLevelRemoval.ts';
import { useRowEditing, type RowEditing } from './useRowEditing.ts';

const LEVELS_TITLE_ID = 'levels-title';

export interface MapSectionProps {
  readonly map: DashboardLotMap;
  readonly onSaved: (map: DashboardLotMap) => void;
}

interface LevelsSectionProps extends MapSectionProps {
  readonly onStale: () => Promise<boolean>;
}

type LevelChange = 'added' | 'renamed' | 'removed';

interface LevelStatus {
  readonly code: string;
  readonly change: LevelChange;
}

type LevelStatusRecorder = (saved: DashboardLotMap, status: LevelStatus) => void;

// The rename form takes the add form's place while it is open, so the section offers one form at a time.
export function LevelsSection({ map, onSaved, onStale }: LevelsSectionProps) {
  const text = useText();
  const { status, record } = useLevelStatus(onSaved);
  const renaming = useRowEditing(renameButtonIdOf);
  const removal = useLevelRemoval({ lotId: map.lotId, onRemoved: useRemovedLevelRecorder(record, renaming), onStale });
  return (
    <section className="section" aria-labelledby={LEVELS_TITLE_ID}>
      <h2 id={LEVELS_TITLE_ID} className="section-title" tabIndex={-1}>
        {text.map.levelsTitle}
      </h2>
      <p className="lead">{map.levels.length === 0 ? text.map.noLevels : text.map.levelsHelp}</p>
      {map.levels.length === 0 ? null : <LevelOrderList lotId={map.lotId} levels={map.levels} onSaved={onSaved} onStale={onStale} actions={{ onRename: renaming.open, removal }} />}
      <RemovalRefusal removal={removal} />
      <LevelForm map={map} renaming={renaming} record={record} />
      <p role="status">{status === null ? null : statusTextOf(status, text)}</p>
    </section>
  );
}

// After LEVEL_NOT_FOUND the map was read again and the row may be gone, so the refusal is said under the list.
function RemovalRefusal({ removal }: { readonly removal: LevelRemoval }) {
  return removal.refusal === null ? null : <ErrorNotice key={removal.refusal.key} code={removal.refusal.code} takesFocus />;
}

interface LevelFormProps {
  readonly map: DashboardLotMap;
  readonly renaming: RowEditing;
  readonly record: LevelStatusRecorder;
}

function LevelForm({ map, renaming, record }: LevelFormProps) {
  const renamed = map.levels.find(({ id }) => id === renaming.editingId);
  if (renamed === undefined) {
    return <AddLevelForm lotId={map.lotId} onAdded={(saved, code) => record(saved, { code, change: 'added' })} emphasis={map.levels.length === 0 ? 'primary' : 'secondary'} />;
  }
  const onRenamed = (saved: DashboardLotMap, code: string) => {
    record(saved, { code, change: 'renamed' });
    renaming.close();
  };
  return <RenameLevelForm key={renamed.id} lotId={map.lotId} level={renamed} onSaved={onRenamed} onCancel={renaming.close} />;
}

// The removed row is gone, so focus goes to the section title; a rename form open on that level goes with it.
function useRemovedLevelRecorder(record: LevelStatusRecorder, renaming: RowEditing) {
  const focusAfterRender = useFocusAfterRender();
  return (saved: DashboardLotMap, level: DashboardMapLevel) => {
    record(saved, { code: level.code, change: 'removed' });
    if (renaming.editingId === level.id) {
      renaming.drop();
    }
    focusAfterRender(LEVELS_TITLE_ID);
  };
}

function useLevelStatus(onSaved: (map: DashboardLotMap) => void) {
  const [status, setStatus] = useState<LevelStatus | null>(null);
  const record: LevelStatusRecorder = (saved, levelStatus) => {
    onSaved(saved);
    setStatus(levelStatus);
  };
  return { status, record };
}

function statusTextOf({ code, change }: LevelStatus, text: Dictionary): string {
  const sentences: Readonly<Record<LevelChange, string>> = { added: text.map.levelAdded, renamed: text.map.edit.levelSaved, removed: text.levelRemoval.removed };
  return interpolate(sentences[change], { code });
}
