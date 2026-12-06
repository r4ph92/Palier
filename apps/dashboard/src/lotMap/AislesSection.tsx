import type { DashboardLotMap, DashboardMapAisle, DashboardMapLevel } from '@palier/shared-types';
import { useState, type ComponentProps } from 'react';
import { ErrorNotice } from '../components/ErrorNotice.tsx';
import { useLanguage, useText } from '../i18n/LanguageContext.tsx';
import { AddAisleForm } from './AddAisleForm.tsx';
import { editButtonIdOf } from './AisleRowActions.tsx';
import { statusTextOf, useAisleStatus, type AisleStatusRecorder } from './aisleStatus.ts';
import { AisleTable } from './AisleTable.tsx';
import { EditAisleForm } from './EditAisleForm.tsx';
import type { MapSectionProps } from './LevelsSection.tsx';
import { useAisleRemoval } from './useAisleRemoval.ts';
import { useFocusAfterRender } from './useFocusAfterRender.ts';
import { useRowEditing, type RowEditing } from './useRowEditing.ts';

const AISLES_TITLE_ID = 'aisles-title';

interface AislesSectionProps extends MapSectionProps {
  readonly onStale: () => Promise<boolean>;
}

// One level at a time: its aisles, its plan and the form that adds an aisle to it. Hidden until the lot has a level.
// The edit form takes the add form's place while it is open, so the section offers one form at a time.
export function AislesSection({ map, onSaved, onStale }: AislesSectionProps) {
  const { text, language } = useLanguage();
  const editing = useRowEditing(editButtonIdOf);
  const { level, select } = useShownLevel(map, editing);
  const { status, record, removal } = useAisleChanges({ map, onSaved, onStale, editing });
  if (level === undefined) {
    return null;
  }
  return (
    <section className="section" aria-labelledby={AISLES_TITLE_ID}>
      <h2 id={AISLES_TITLE_ID} className="section-title" tabIndex={-1}>
        {text.map.aislesTitle}
      </h2>
      <LevelSelect levels={map.levels} selectedId={level.id} onSelect={select} />
      <AisleList aisles={level.aisles} onEdit={editing.open} removal={removal} />
      <AisleForm lotId={map.lotId} level={level} editing={editing} record={record} />
      <p role="status">{statusTextOf(status, text, language)}</p>
    </section>
  );
}

// A refused removal is said under the table: after AISLE_NOT_FOUND the map was read again and the row may be gone.
function AisleList({ removal, ...table }: ComponentProps<typeof AisleTable>) {
  return (
    <>
      <AisleTable removal={removal} {...table} />
      {removal.refusal === null ? null : <ErrorNotice key={removal.refusal.key} code={removal.refusal.code} takesFocus />}
    </>
  );
}

function useAisleChanges({ map, onSaved, onStale, editing }: AislesSectionProps & { readonly editing: RowEditing }) {
  const { status, record } = useAisleStatus(onSaved);
  const removal = useAisleRemoval({ lotId: map.lotId, onRemoved: useRemovedAisleRecorder(record, editing), onStale });
  return { status, record, removal };
}

// The removed row is gone, so focus goes to the section title; an edit form open on that aisle goes with it.
function useRemovedAisleRecorder(record: AisleStatusRecorder, editing: RowEditing) {
  const focusAfterRender = useFocusAfterRender();
  return (saved: DashboardLotMap, aisle: DashboardMapAisle) => {
    record(saved, { kind: 'removed', code: aisle.code, spotCount: aisle.spotCount });
    if (editing.editingId === aisle.id) {
      editing.drop();
    }
    focusAfterRender(AISLES_TITLE_ID);
  };
}

interface AisleFormProps {
  readonly lotId: string;
  readonly level: DashboardMapLevel;
  readonly editing: RowEditing;
  readonly record: AisleStatusRecorder;
}

function AisleForm({ lotId, level, editing, record }: AisleFormProps) {
  const edited = level.aisles.find(({ id, isExitLane }) => id === editing.editingId && !isExitLane);
  if (edited === undefined) {
    return <AddAisleForm key={level.id} lotId={lotId} level={level} onAdded={(saved, code) => record(saved, { kind: 'added', code, level: level.code })} />;
  }
  const onSaved = (saved: DashboardLotMap, code: string) => {
    record(saved, { kind: 'saved', code });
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
