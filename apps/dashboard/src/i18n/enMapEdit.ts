import type { frMapEdit } from './frMapEdit.ts';

export const enMapEdit: typeof frMapEdit = {
  renameLevel: { shown: 'Rename', name: 'Rename level %{code}' },
  levelTitle: 'Rename level %{code}',
  levelHelp: 'Its aisles keep their minors and their place on the plan.',
  levelSaved: 'Level %{code} saved.',
  editAisle: { shown: 'Edit', name: 'Edit aisle %{code}' },
  aisleTitle: 'Edit aisle %{code}',
  aisleHelp: 'Its beacon keeps minor %{minor}.',
  aisleSaved: 'Aisle %{code} saved.',
  planDraft: 'Aisle being edited, dashed.',
  actionsColumn: 'Aisle actions',
  save: 'Save',
  saving: 'Saving…',
  cancel: 'Cancel',
};
