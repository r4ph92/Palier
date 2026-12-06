import type { DashboardLotMap } from '@palier/shared-types';
import { useState } from 'react';
import { interpolate } from '../i18n/interpolate.ts';
import { useText } from '../i18n/LanguageContext.tsx';
import { AddLevelForm } from './AddLevelForm.tsx';
import { LevelOrderList, renameButtonIdOf } from './LevelOrderList.tsx';
import { RenameLevelForm } from './RenameLevelForm.tsx';
import { useRowEditing, type RowEditing } from './useRowEditing.ts';

export interface MapSectionProps {
  readonly map: DashboardLotMap;
  readonly onSaved: (map: DashboardLotMap) => void;
}

interface LevelsSectionProps extends MapSectionProps {
  readonly onStale: () => Promise<boolean>;
}

interface LevelStatus {
  readonly code: string;
  readonly renamed: boolean;
}

// The rename form takes the add form's place while it is open, so the section offers one form at a time.
export function LevelsSection({ map, onSaved, onStale }: LevelsSectionProps) {
  const text = useText();
  const { status, record } = useLevelStatus(onSaved);
  const renaming = useRowEditing(renameButtonIdOf);
  return (
    <section className="section" aria-labelledby="levels-title">
      <h2 id="levels-title" className="section-title">
        {text.map.levelsTitle}
      </h2>
      <p className="lead">{map.levels.length === 0 ? text.map.noLevels : text.map.levelsHelp}</p>
      {map.levels.length === 0 ? null : <LevelOrderList lotId={map.lotId} levels={map.levels} onSaved={onSaved} onStale={onStale} onRename={renaming.open} />}
      <LevelForm map={map} renaming={renaming} record={record} />
      <p role="status">{status === null ? null : interpolate(status.renamed ? text.map.edit.levelSaved : text.map.levelAdded, { code: status.code })}</p>
    </section>
  );
}

interface LevelFormProps {
  readonly map: DashboardLotMap;
  readonly renaming: RowEditing;
  readonly record: (saved: DashboardLotMap, status: LevelStatus) => void;
}

function LevelForm({ map, renaming, record }: LevelFormProps) {
  const renamed = map.levels.find(({ id }) => id === renaming.editingId);
  if (renamed === undefined) {
    return <AddLevelForm lotId={map.lotId} onAdded={(saved, code) => record(saved, { code, renamed: false })} emphasis={map.levels.length === 0 ? 'primary' : 'secondary'} />;
  }
  const onRenamed = (saved: DashboardLotMap, code: string) => {
    record(saved, { code, renamed: true });
    renaming.close();
  };
  return <RenameLevelForm key={renamed.id} lotId={map.lotId} level={renamed} onSaved={onRenamed} onCancel={renaming.close} />;
}

function useLevelStatus(onSaved: (map: DashboardLotMap) => void) {
  const [status, setStatus] = useState<LevelStatus | null>(null);
  const record = (saved: DashboardLotMap, levelStatus: LevelStatus) => {
    onSaved(saved);
    setStatus(levelStatus);
  };
  return { status, record };
}
