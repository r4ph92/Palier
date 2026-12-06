import type { DashboardLotMap, DashboardMapLevel } from '@palier/shared-types';
import type { LevelDraft, LevelDraftField } from '@palier/shared-types/levelDraft';
import { dashboardClient } from '../api/dashboardClient.ts';
import { useFieldForm, type FieldForm } from '../forms/useFieldForm.ts';
import { LEVEL_FIELD_OF_CODE, readLevel } from './useAddLevelForm.ts';

export interface RenameLevelTarget {
  readonly lotId: string;
  readonly level: DashboardMapLevel;
  readonly onSaved: (map: DashboardLotMap, code: string) => void;
}

export function useRenameLevelForm({ lotId, level, onSaved }: RenameLevelTarget): FieldForm<LevelDraftField> {
  const send = async (draft: LevelDraft) => onSaved(await dashboardClient.renameLevel(lotId, level.id, draft), draft.code);
  return useFieldForm({ initialValues: { code: level.code }, read: readLevel, send, fieldOfCode: LEVEL_FIELD_OF_CODE });
}
