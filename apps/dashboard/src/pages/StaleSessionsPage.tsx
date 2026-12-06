import type { DashboardStaleSessions } from '@palier/shared-types';
import { STALE_SESSION_LIST_LIMIT } from '@palier/shared-types/staleSessions';
import { useCallback, type ReactNode } from 'react';
import { dashboardClient } from '../api/dashboardClient.ts';
import { useResource } from '../api/useResource.ts';
import { AppLink } from '../components/AppLink.tsx';
import { ErrorNotice } from '../components/ErrorNotice.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { RetryableFailure, type RetryableFailureProps } from '../components/RetryableFailure.tsx';
import { SkeletonRows } from '../components/SkeletonRows.tsx';
import { StateMark } from '../components/StateMark.tsx';
import { formatCount } from '../i18n/formatNumbers.ts';
import { interpolate } from '../i18n/interpolate.ts';
import { useLanguage, useText } from '../i18n/LanguageContext.tsx';
import { pluralOf } from '../i18n/plural.ts';
import { lotPath } from '../navigation/routes.ts';
import { PRESENCE_STATUS_ID } from '../staleSessions/staleSessionIds.ts';
import { StaleSessionsTable } from '../staleSessions/StaleSessionsTable.tsx';
import { usePresenceConfirmation, type PresenceConfirmation } from '../staleSessions/usePresenceConfirmation.ts';
import { NotFoundPage } from './NotFoundPage.tsx';

const LOADING_ROWS = 3;
const COUNT_ID = 'stale-sessions-count';

export function StaleSessionsPage({ lotId }: { readonly lotId: string }) {
  const text = useText();
  const { resource, reload, isReloading } = useResource(useCallback(() => dashboardClient.staleSessions(lotId), [lotId]));
  if (resource.status === 'loading') {
    return (
      <>
        <PageHeader eyebrow={text.lot.eyebrow} title={text.staleSessions.title} />
        <p className="check-status" />
        <StaleSessionsIntro count={<span className="count-placeholder" aria-hidden="true" />} />
        <SkeletonRows count={LOADING_ROWS} label={text.app.loading} />
      </>
    );
  }
  if (resource.status === 'failed') {
    return resource.error.code === 'LOT_NOT_FOUND' ? <NotFoundPage /> : <StaleSessionsUnavailable lotId={lotId} code={resource.error.code} onRetry={reload} isRetrying={isReloading} />;
  }
  return <StaleSessionsView lotId={lotId} initial={resource.value} />;
}

function StaleSessionsUnavailable({ lotId, ...failure }: RetryableFailureProps & { readonly lotId: string }) {
  const text = useText();
  return (
    <>
      <PageHeader eyebrow={text.lot.eyebrow} title={text.staleSessions.title} />
      <div className="actions-row">
        <RetryableFailure {...failure} />
        <BackLink lotId={lotId} />
      </div>
    </>
  );
}

function StaleSessionsView({ lotId, initial }: { readonly lotId: string; readonly initial: DashboardStaleSessions }) {
  const { staleSessions: text, lot } = useText();
  const confirmation = usePresenceConfirmation(lotId, initial);
  return (
    <>
      <PageHeader eyebrow={lot.eyebrow} title={interpolate(text.titleInLot, { lot: initial.lotName })} />
      {confirmation.listRefusal === null ? null : <ErrorNotice code={confirmation.listRefusal.code} values={confirmation.listRefusal.values} takesFocus />}
      <ConfirmationStatusLine status={confirmation} />
      {confirmation.sessions.length === 0 ? <EmptyList /> : <FlaggedSessions lotId={lotId} confirmation={confirmation} />}
      <BackLink lotId={lotId} />
    </>
  );
}

function FlaggedSessions({ lotId, confirmation }: { readonly lotId: string; readonly confirmation: PresenceConfirmation }) {
  return (
    <>
      <StaleSessionsIntro count={<SessionCount total={confirmation.sessions.length} />} />
      <StaleSessionsTable lotId={lotId} confirmation={confirmation} labelledBy={COUNT_ID} />
    </>
  );
}

// The loading page draws the same count line and hint, so the table does not move down when the list arrives.
function StaleSessionsIntro({ count }: { readonly count: ReactNode }) {
  const { staleSessions: text } = useText();
  return (
    <>
      <p id={COUNT_ID} className="number-cell">
        {count}
      </p>
      <p className="muted">{text.hint}</p>
    </>
  );
}

// The API never returns more than the limit and does not say whether more are flagged, so a full list is shown as the first of them (decision 043).
function SessionCount({ total }: { readonly total: number }) {
  const { text, language } = useLanguage();
  if (total >= STALE_SESSION_LIST_LIMIT) {
    return interpolate(text.staleSessions.countCapped, { count: formatCount(total, language) });
  }
  return pluralOf(text.staleSessions.count, total, language);
}

// The line takes focus when the last session is confirmed, since the button that had it is gone.
type StatusProps = { readonly status: Pick<PresenceConfirmation, 'confirmingPlate' | 'confirmedPlate' | 'action'> };

function ConfirmationStatusLine({ status }: StatusProps) {
  return (
    <p role="status" id={PRESENCE_STATUS_ID} tabIndex={-1} className="check-status">
      <ConfirmationStatusText status={status} />
    </p>
  );
}

function ConfirmationStatusText({ status: { confirmingPlate, confirmedPlate, action } }: StatusProps) {
  const { staleSessions: text } = useText();
  const closes = action === 'CLOSE';
  if (confirmingPlate !== null) {
    return <span className="muted">{interpolate(closes ? text.closing.status : text.confirming.status, { plate: confirmingPlate })}</span>;
  }
  return confirmedPlate === null ? null : <StateMark tone="free" label={interpolate(closes ? text.closed : text.confirmed, { plate: confirmedPlate })} wraps />;
}

function EmptyList() {
  const { staleSessions: text } = useText();
  return (
    <>
      <p>{text.empty}</p>
      <p className="muted">{text.emptyHint}</p>
    </>
  );
}

function BackLink({ lotId }: { readonly lotId: string }) {
  const text = useText();
  return (
    <AppLink href={lotPath(lotId)} className="text-link">
      {text.staleSessions.back}
    </AppLink>
  );
}
