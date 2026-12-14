import type { CreatedGate, DashboardLotGates } from '@palier/shared-types';
import { useState } from 'react';
import { useText } from '../i18n/LanguageContext.tsx';
import { AddGateForm } from '../gates/AddGateForm.tsx';
import { DeviceKeyPanel } from '../gates/DeviceKeyPanel.tsx';
import { GATE_LIST_TITLE_ID, GateList } from '../gates/GateList.tsx';
import type { EntryAisleChoice } from '../gates/entryAisleChoices.ts';
import { gateStaleData, type GateNotice, type GateRefreshes, type ShownNotice } from '../gates/gateNotice.ts';
import type { ShownKey } from '../gates/useGateSecrets.ts';
import { useGatesPage } from '../gates/useGatesPage.ts';
import { useFocusAfterRender } from '../lotMap/useFocusAfterRender.ts';
import { LotSubpageFailure, LotSubpageFrame, LotSubpageLoading, type LotSubpage } from './LotSubpage.tsx';

const LOADING_ROWS = 3;

export function GatesPage({ lotId }: { readonly lotId: string }) {
  const text = useText();
  const { resource, reload, isReloading, show, refreshes } = useGatesPage(lotId);
  const page = { lotId, text: text.gates, loadingRows: LOADING_ROWS };
  if (resource.status === 'loading') {
    return <LotSubpageLoading page={page} />;
  }
  if (resource.status === 'failed') {
    return <LotSubpageFailure page={page} failure={{ code: resource.error.code, onRetry: reload, isRetrying: isReloading }} />;
  }
  return <GatesView page={page} lotGates={resource.value.lotGates} entryAisles={resource.value.entryAisles} onSaved={show} refreshes={refreshes} />;
}

interface GatesViewProps {
  readonly page: LotSubpage;
  readonly lotGates: DashboardLotGates;
  readonly entryAisles: readonly EntryAisleChoice[];
  readonly onSaved: (lotGates: DashboardLotGates) => void;
  readonly refreshes: GateRefreshes;
}

// The one-time key stays above the list, even after the list is read again, until the operator dismisses it or leaves.
function GatesView({ page, lotGates, entryAisles, onSaved, refreshes }: GatesViewProps) {
  const text = useText();
  const { shownKey, dismissKey, onAdded, context, notices } = useGatesView({ lotGates, entryAisles, onSaved, refreshes });
  return (
    <LotSubpageFrame page={page} lotName={lotGates.lotName}>
      <p className="lead">{text.gates.intro}</p>
      {shownKey === null ? null : <DeviceKeyPanel key={shownKey.deviceKey} shownKey={shownKey} onDismiss={dismissKey} />}
      <GateList lotGates={lotGates} notice={notices.shown} context={context} />
      <AddGateForm lotId={lotGates.lotId} onAdded={onAdded} />
    </LotSubpageFrame>
  );
}

function useGatesView({ lotGates, entryAisles, onSaved, refreshes }: Omit<GatesViewProps, 'page'>) {
  const [shownKey, setShownKey] = useState<ShownKey | null>(null);
  const notices = useGateNotices();
  const focusAfterRender = useFocusAfterRender();
  const onAdded = (created: CreatedGate, gateName: string) => {
    showListAfterAdd(created, { onSaved, refreshes });
    setShownKey({ gateId: created.gateId, deviceKey: created.deviceKey, gateName });
  };
  const dismissKey = () => {
    setShownKey(null);
    focusAfterRender(GATE_LIST_TITLE_ID);
  };
  const { lotId, lotName } = lotGates;
  const context = { lotId, lotName, entryAisles, onSaved, onKey: setShownKey, onNotice: notices.show, staleData: gateStaleData(refreshes) };
  return { shownKey, dismissKey, onAdded, context, notices };
}

// The API answers the key even when it could not read the list again: the page reads it itself.
function showListAfterAdd({ lotGates }: CreatedGate, { onSaved, refreshes }: Pick<GatesViewProps, 'onSaved' | 'refreshes'>): void {
  if (lotGates === null) {
    void refreshes.gates();
    return;
  }
  onSaved(lotGates);
}

// Each notice gets its own key, so the same refusal twice takes focus twice.
function useGateNotices(): { readonly shown: ShownNotice; readonly show: (notice: GateNotice) => void } {
  const [shown, setShown] = useState<ShownNotice>({ notice: null, key: 0 });
  const show = (notice: GateNotice) => setShown((previous) => ({ notice, key: previous.key + 1 }));
  return { shown, show };
}
