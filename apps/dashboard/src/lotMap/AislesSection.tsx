import type { DashboardLotMap, DashboardMapLevel } from '@palier/shared-types';
import { useState } from 'react';
import { interpolate } from '../i18n/interpolate.ts';
import { useText } from '../i18n/LanguageContext.tsx';
import { AddAisleForm } from './AddAisleForm.tsx';
import { AisleTable, editButtonIdOf } from './AisleTable.tsx';
import { EditAisleForm } from './EditAisleForm.tsx';
import type { MapSectionProps } from './LevelsSection.tsx';
import { useRowEditing, type RowEditing } from './useRowEditing.ts';

// An added aisle names its level; a saved edit names the aisle alone.
interface AisleStatus {
  readonly code: string;
  readonly level: string | null;
}

// One level at a time: its aisles, its plan and the form that adds an aisle to it. Hidden until the lot has a level.
// The edit form takes the add form's place while it is open, so the section offers one form at a time.
export function AislesSection({ map, onSaved }: MapSectionProps) {
  const text = useText();
  const editing = useRowEditing(editButtonIdOf);
  const { level, select } = useShownLevel(map, editing);
  const { status, record } = useAisleStatus(onSaved);
  if (level === undefined) {
    return null;
  }
  return (
    <section className="section" aria-labelledby="aisles-title">
      <h2 id="aisles-title" className="section-title">
        {text.map.aislesTitle}
      </h2>
      <LevelSelect levels={map.levels} selectedId={level.id} onSelect={select} />
      <AisleTable aisles={level.aisles} onEdit={editing.open} />
      <AisleForm lotId={map.lotId} level={level} editing={editing} record={record} />
      <p role="status">{statusTextOf(status, text.map)}</p>
    </section>
  );
}

interface AisleFormProps {
  readonly lotId: string;
  readonly level: DashboardMapLevel;
  readonly editing: RowEditing;
  readonly record: (saved: DashboardLotMap, status: AisleStatus) => void;
}

function AisleForm({ lotId, level, editing, record }: AisleFormProps) {
  const edited = level.aisles.find(({ id, isExitLane }) => id === editing.editingId && !isExitLane);
  if (edited === undefined) {
    return <AddAisleForm key={level.id} lotId={lotId} level={level} onAdded={(saved, code) => record(saved, { code, level: level.code })} />;
  }
  const onSaved = (saved: DashboardLotMap, code: string) => {
    record(saved, { code, level: null });
    editing.close();
  };
  return <EditAisleForm key={edited.id} lotId={lotId} level={level} aisle={edited} onSaved={onSaved} onCancel={editing.close} />;
}

// Another level shows other aisles, so an edit form open on this one closes.
function useShownLevel(map: DashboardLotMap, editing: RowEditing) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const select = (levelId: string) => {
    setSelectedId(levelId);
    editing.drop();
  };
  return { level: map.levels.find(({ id }) => id === selectedId) ?? map.levels[0], select };
}

function statusTextOf(status: AisleStatus | null, text: ReturnType<typeof useText>['map']): string | null {
  if (status === null) {
    return null;
  }
  return status.level === null ? interpolate(text.edit.aisleSaved, { code: status.code }) : interpolate(text.aisleAdded, { code: status.code, level: status.level });
}

function useAisleStatus(onSaved: (map: DashboardLotMap) => void) {
  const [status, setStatus] = useState<AisleStatus | null>(null);
  const record = (saved: DashboardLotMap, aisleStatus: AisleStatus) => {
    onSaved(saved);
    setStatus(aisleStatus);
  };
  return { status, record };
}

interface LevelSelectProps {
  readonly levels: readonly DashboardMapLevel[];
  readonly selectedId: string;
  readonly onSelect: (levelId: string) => void;
}

function LevelSelect({ levels, selectedId, onSelect }: LevelSelectProps) {
  const text = useText();
  return (
    <div className="field">
      <label htmlFor="aisles-level" className="field-label">
        {text.map.levelSelectLabel}
      </label>
      <select id="aisles-level" className="field-input field-select" value={selectedId} onChange={(event) => onSelect(event.target.value)}>
        {levels.map(({ id, code }) => (
          <option key={id} value={id}>
            {code}
          </option>
        ))}
      </select>
    </div>
  );
}
