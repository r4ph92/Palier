import type { DashboardGate } from '@palier/shared-types';
import { useState } from 'react';
import { dashboardClient } from '../api/dashboardClient.ts';
import { followUpRefusal } from '../api/followUpRefusal.ts';
import { useGuardedRequest } from '../forms/useGuardedRequest.ts';
import { useSessionRefresh } from '../session/SessionRefreshContext.tsx';
import type { GateItemContext } from './GateItem.tsx';
import { refusedNotice } from './gateNotice.ts';

// The select's value for no aisle at all.
export const NO_ENTRY_AISLE = '';

export interface EntryAisleChange {
  // The aisle being saved while the request runs, else the one the API answered.
  readonly value: string;
  readonly busy: boolean;
  readonly change: (value: string) => void;
}

// Saved as soon as it is chosen; a choice made while the last one is on its way is ignored.
export function useEntryAisleChange(gate: DashboardGate, context: GateItemContext): EntryAisleChange {
  const request = useGuardedRequest();
  const [chosen, setChosen] = useState(NO_ENTRY_AISLE);
  const send = useEntryAisleSender(gate, context);
  const change = (value: string) => {
    if (request.busy) {
      return;
    }
    setChosen(value);
    void request.run(() => send(value === NO_ENTRY_AISLE ? null : value));
  };
  return { value: request.busy ? chosen : (gate.entryAisleId ?? NO_ENTRY_AISLE), busy: request.busy, change };
}

// The answer is the lot's gates, shown at once; a refusal is said under the list's title, and the select goes back to the saved aisle.
function useEntryAisleSender(gate: DashboardGate, { lotId, onSaved, onNotice, staleData }: GateItemContext) {
  const refreshSession = useSessionRefresh();
  return async (aisleId: string | null) => {
    try {
      onSaved(await dashboardClient.changeGateEntryAisle(lotId, gate.id, { aisleId }));
      onNotice({ kind: 'entryAisleSaved', gateId: gate.id, gateName: gate.name });
    } catch (failure) {
      onNotice(refusedNotice(await followUpRefusal(failure, { refreshSession, ...staleData })));
    }
  };
}
