import type { DashboardLotMap } from '@palier/shared-types';
import { useState } from 'react';
import type { DisplayedErrorCode } from '../api/DashboardApiError.ts';
import { followUpRefusal } from '../api/followUpRefusal.ts';
import { useGuardedRequest } from '../forms/useGuardedRequest.ts';
import { useSessionRefresh } from '../session/SessionRefreshContext.tsx';

interface RemovableRow {
  readonly id: string;
}

export interface MapRemovalTarget<Row extends RemovableRow> {
  readonly send: (row: Row) => Promise<DashboardLotMap>;
  readonly onRemoved: (map: DashboardLotMap, row: Row) => void;
  // The refusal that means the row left the map under the page: the map is read again before it is said.
  readonly goneCode: DisplayedErrorCode;
  // Reads the map again; false when that read failed.
  readonly onStale: () => Promise<boolean>;
}

// Keyed, so the same refusal twice in a row is announced and focused again.
export interface RemovalRefusal {
  readonly code: DisplayedErrorCode;
  readonly key: number;
}

export interface MapRemoval<Row extends RemovableRow> {
  readonly confirming: Row | null;
  readonly cancelledId: string | null;
  readonly removing: boolean;
  readonly refusal: RemovalRefusal | null;
  readonly ask: (row: Row) => void;
  readonly cancel: () => void;
  readonly confirm: () => Promise<void>;
}

// A row of the map removed after an in-row question; a refused removal leaves the row and says why, the map shows only what the API answered.
export function useMapRemoval<Row extends RemovableRow>(target: MapRemovalTarget<Row>): MapRemoval<Row> {
  const request = useGuardedRequest();
  const question = useRemovalQuestion<Row>();
  const { refusal, remove, forget } = useRemover(target);
  const ask = (row: Row) => {
    forget();
    question.ask(row);
  };
  const confirm = () => {
    const row = question.confirming;
    return row === null ? Promise.resolve() : request.run(() => remove(row).finally(question.close));
  };
  return { confirming: question.confirming, cancelledId: question.cancelledId, removing: request.busy, refusal, ask, cancel: question.cancel, confirm };
}

function useRemovalQuestion<Row extends RemovableRow>() {
  const [confirming, setConfirming] = useState<Row | null>(null);
  const [cancelledId, setCancelledId] = useState<string | null>(null);
  const ask = (row: Row) => {
    setCancelledId(null);
    setConfirming(row);
  };
  const cancel = () => {
    setCancelledId(confirming?.id ?? null);
    setConfirming(null);
  };
  return { confirming, cancelledId, ask, cancel, close: () => setConfirming(null) };
}

function useRemover<Row extends RemovableRow>({ send, onRemoved, goneCode, onStale }: MapRemovalTarget<Row>) {
  const refreshSession = useSessionRefresh();
  const [refusal, setRefusal] = useState<RemovalRefusal | null>(null);
  const remove = async (row: Row) => {
    try {
      onRemoved(await send(row), row);
    } catch (failure) {
      const refreshOn = (code: DisplayedErrorCode) => (code === goneCode ? onStale() : null);
      const { code } = await followUpRefusal(failure, { refreshSession, refreshOn, reloadFailedCode: 'MAP_RELOAD_FAILED' });
      setRefusal((previous) => ({ code, key: (previous?.key ?? 0) + 1 }));
    }
  };
  return { refusal, remove, forget: () => setRefusal(null) };
}
