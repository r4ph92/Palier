import type { DashboardLotMap, DashboardMapAisle } from '@palier/shared-types';
import { useState } from 'react';
import { dashboardClient } from '../api/dashboardClient.ts';
import type { DisplayedErrorCode } from '../api/DashboardApiError.ts';
import { followUpRefusal } from '../api/followUpRefusal.ts';
import { useGuardedRequest } from '../forms/useGuardedRequest.ts';
import { useSessionRefresh } from '../session/SessionRefreshContext.tsx';

export interface AisleRemovalTarget {
  readonly lotId: string;
  readonly onRemoved: (map: DashboardLotMap, aisle: DashboardMapAisle) => void;
  // The aisle left the map under the page: it reads the map again; false when that read failed.
  readonly onStale: () => Promise<boolean>;
}

// Keyed, so the same refusal twice in a row is announced and focused again.
export interface RemovalRefusal {
  readonly code: DisplayedErrorCode;
  readonly key: number;
}

export interface AisleRemoval {
  readonly confirming: DashboardMapAisle | null;
  readonly cancelledId: string | null;
  readonly removing: boolean;
  readonly refusal: RemovalRefusal | null;
  readonly ask: (aisle: DashboardMapAisle) => void;
  readonly cancel: () => void;
  readonly confirm: () => Promise<void>;
}

// A refused removal leaves the aisle on the map and says why; the map shows only what the API answered.
export function useAisleRemoval(target: AisleRemovalTarget): AisleRemoval {
  const request = useGuardedRequest();
  const question = useRemovalQuestion();
  const { refusal, remove, forget } = useRemover(target);
  const ask = (aisle: DashboardMapAisle) => {
    forget();
    question.ask(aisle);
  };
  const confirm = () => {
    const aisle = question.confirming;
    return aisle === null ? Promise.resolve() : request.run(() => remove(aisle).finally(question.close));
  };
  return { confirming: question.confirming, cancelledId: question.cancelledId, removing: request.busy, refusal, ask, cancel: question.cancel, confirm };
}

function useRemovalQuestion() {
  const [confirming, setConfirming] = useState<DashboardMapAisle | null>(null);
  const [cancelledId, setCancelledId] = useState<string | null>(null);
  const ask = (aisle: DashboardMapAisle) => {
    setCancelledId(null);
    setConfirming(aisle);
  };
  const cancel = () => {
    setCancelledId(confirming?.id ?? null);
    setConfirming(null);
  };
  return { confirming, cancelledId, ask, cancel, close: () => setConfirming(null) };
}

function useRemover({ lotId, onRemoved, onStale }: AisleRemovalTarget) {
  const refreshSession = useSessionRefresh();
  const [refusal, setRefusal] = useState<RemovalRefusal | null>(null);
  const remove = async (aisle: DashboardMapAisle) => {
    try {
      onRemoved(await dashboardClient.removeAisle(lotId, aisle.id), aisle);
    } catch (failure) {
      const refreshOn = (code: DisplayedErrorCode) => (code === 'AISLE_NOT_FOUND' ? onStale() : null);
      const { code } = await followUpRefusal(failure, { refreshSession, refreshOn, reloadFailedCode: 'MAP_RELOAD_FAILED' });
      setRefusal((previous) => ({ code, key: (previous?.key ?? 0) + 1 }));
    }
  };
  return { refusal, remove, forget: () => setRefusal(null) };
}
