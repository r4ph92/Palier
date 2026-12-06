import { useState } from 'react';
import { useFocusAfterRender } from './useFocusAfterRender.ts';

// One row open for editing at a time, kept by id so the form always reads the row from the latest saved map.
// Closing gives focus back to the button that opened the form.
export function useRowEditing(openerIdOf: (rowId: string) => string) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const focusAfterRender = useFocusAfterRender();
  const close = () => {
    if (editingId !== null) {
      focusAfterRender(openerIdOf(editingId));
    }
    setEditingId(null);
  };
  const open = (rowId: string) => setEditingId(rowId);
  // Closes without moving focus, when the opener left the page with the form.
  const drop = () => setEditingId(null);
  return { editingId, open, close, drop };
}

export type RowEditing = ReturnType<typeof useRowEditing>;
