import type { DashboardStaleSession, DashboardStaleSessions } from '@palier/shared-types';
import { useState } from 'react';
import { dashboardClient } from '../api/dashboardClient.ts';
import { type Refusal } from '../api/followUpRefusal.ts';
import { type FlaggedListConfig, useFlaggedRowAction } from '../flaggedList/useFlaggedRowAction.ts';
import { usePlateLabel } from '../sessions/usePlateLabel.ts';
import { presenceButtonId, PRESENCE_STATUS_ID } from './staleSessionIds.ts';

type PlateLabel = (plate: string | null) => string;

// What the operator did after going to look: the vehicle is there (PRESENCE), or the spot is empty and the session closes at its last proof (CLOSE).
export type StaleSessionAction = 'PRESENCE' | 'CLOSE';

export interface RowRefusal extends Refusal {
  readonly sessionId: string;
  readonly plate: string;
}

// The closing asks first: the row shows a question with Confirmer and Annuler until the operator answers.
export interface CloseQuestion {
  readonly askingId: string | null;
  // The session whose question was cancelled: its close button takes the focus back.
  readonly cancelledId: string | null;
  readonly ask: (session: DashboardStaleSession) => void;
  readonly cancel: () => void;
}

export interface PresenceConfirmation {
  readonly sessions: readonly DashboardStaleSession[];
  // The session being confirmed or closed; its row shows the busy state and no other row accepts a click meanwhile.
  readonly confirmingId: string | null;
  // Its plate and the action, for the status line while the request runs.
  readonly confirmingPlate: string | null;
  readonly refusal: RowRefusal | null;
  // The plate handled last, for the status line; any later click forgets it.
  readonly confirmedPlate: string | null;
  readonly action: StaleSessionAction | null;
  // A refusal whose row the reloaded list no longer has, such as a session that left meanwhile: the page says it in the status line instead.
  readonly listRefusal: Refusal | null;
  readonly confirm: (session: DashboardStaleSession) => Promise<void>;
  readonly close: (session: DashboardStaleSession) => Promise<void>;
  readonly question: CloseQuestion;
}

function configOf(lotId: string, initial: DashboardStaleSessions, plateLabel: PlateLabel): FlaggedListConfig<DashboardStaleSession, DashboardStaleSessions> {
  return {
    initial: initial.sessions,
    idOf: ({ id }) => id,
    rowsOf: ({ sessions }) => sessions,
    reload: async () => (await dashboardClient.staleSessions(lotId)).sessions,
    outOfDateCodes: ['LOT_BUSY', 'SESSION_NOT_FOUND'],
    notFoundCode: 'SESSION_NOT_FOUND',
    goneRefusal: (session, values) => ({ code: 'STALE_SESSION_GONE', values: { ...values, plate: plateLabel(session.plate) } }),
    focusIdOf: presenceButtonId,
    emptyFocusId: PRESENCE_STATUS_ID,
  };
}

function requestOf(action: StaleSessionAction, lotId: string, session: DashboardStaleSession): Promise<DashboardStaleSessions> {
  return action === 'PRESENCE' ? dashboardClient.confirmPresence(lotId, session.id) : dashboardClient.closeAtLastProof(lotId, session.id);
}

function rowRefusalOf(refusal: ({ readonly row: DashboardStaleSession } & Refusal) | null, plateLabel: PlateLabel): RowRefusal | null {
  return refusal === null ? null : { code: refusal.code, values: refusal.values, sessionId: refusal.row.id, plate: plateLabel(refusal.row.plate) };
}

function statusOf(handling: ReturnType<typeof useFlaggedRowAction<DashboardStaleSession, DashboardStaleSessions>>, action: StaleSessionAction | null, plateLabel: PlateLabel) {
  return {
    sessions: handling.rows,
    confirmingId: handling.busy?.id ?? null,
    confirmingPlate: handling.busy ? plateLabel(handling.busy.plate) : null,
    refusal: rowRefusalOf(handling.refusal, plateLabel),
    confirmedPlate: handling.done ? plateLabel(handling.done.plate) : null,
    action,
    listRefusal: handling.listRefusal,
  };
}

export function usePresenceConfirmation(lotId: string, initial: DashboardStaleSessions): PresenceConfirmation {
  const plateLabel = usePlateLabel();
  const handling = useFlaggedRowAction(configOf(lotId, initial, plateLabel));
  const question = useCloseQuestion();
  const [action, setAction] = useState<StaleSessionAction | null>(null);
  const run = (chosen: StaleSessionAction, session: DashboardStaleSession) => {
    setAction(chosen);
    return handling.run(session, () => requestOf(chosen, lotId, session), question.done);
  };
  return {
    ...statusOf(handling, action, plateLabel),
    confirm: (session) => run('PRESENCE', session),
    close: (session) => run('CLOSE', session),
    question,
  };
}

function useCloseQuestion(): CloseQuestion & { readonly done: () => void } {
  const [askingId, setAskingId] = useState<string | null>(null);
  const [cancelledId, setCancelledId] = useState<string | null>(null);
  const ask = (session: DashboardStaleSession) => {
    setCancelledId(null);
    setAskingId(session.id);
  };
  const cancel = () => {
    setCancelledId(askingId);
    setAskingId(null);
  };
  return { askingId, cancelledId, ask, cancel, done: () => setAskingId(null) };
}
