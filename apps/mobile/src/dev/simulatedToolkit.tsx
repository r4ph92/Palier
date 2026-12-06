import { useState } from 'react';
import { Share } from 'react-native';
import type { PositioningCore } from '../positioning/PositioningCore';
import type { DeveloperEntry } from '../screens/DeveloperEntry';
import { BeaconDiagnosticPanel } from './beaconDiagnostic/BeaconDiagnosticPanel';
import { loadBeaconDiagnosticPort, type BeaconDiagnosticPort } from './beaconDiagnostic/beaconDiagnosticPort';
import { BeaconDiagnosticSession } from './beaconDiagnostic/BeaconDiagnosticSession';
import type { DeveloperToolkit } from './DeveloperToolkit';
import { commandActions, signalActions, type PanelAction } from './panelActions';
import { recordEvents } from './recordEvents';
import { SignalJournal } from './SignalJournal';
import { SimulatedPositioningModule } from './SimulatedPositioningModule';
import { SimulatedSignalsPanel } from './SimulatedSignalsPanel';

export interface SimulatedToolkitOptions {
  // The native beacon module of the #14 spike; null when the build does not have it.
  readonly beaconDiagnostic?: BeaconDiagnosticPort | null;
  readonly share?: (report: string) => void;
}

function shareReport(report: string): void {
  // A share sheet that fails to open leaves the report on screen; nothing else to do in a diagnostic.
  Share.share({ message: report }).catch(() => undefined);
}

export function createSimulatedToolkit(now: () => number, options: SimulatedToolkitOptions = {}): DeveloperToolkit {
  const journal = new SignalJournal(() => new Date(now()));
  const simulator = new SimulatedPositioningModule(journal, now);
  const beaconDiagnostic = options.beaconDiagnostic === undefined ? loadBeaconDiagnosticPort() : options.beaconDiagnostic;
  // One session per app run, so leaving the screen never stops a measurement.
  const diagnostic: DiagnosticTools = {
    session: beaconDiagnostic === null ? null : new BeaconDiagnosticSession(beaconDiagnostic, now),
    share: options.share ?? shareReport,
  };

  function bind(core: PositioningCore): DeveloperEntry {
    core.subscribe(recordEvents(journal));
    const signals = signalActions(simulator, core);
    const commands = commandActions(core, now);
    return { label: 'Développeur', Panel: developerPanel({ journal, signals, commands }, diagnostic) };
  }

  return { module: simulator, bind };
}

interface DiagnosticTools {
  readonly session: BeaconDiagnosticSession | null;
  readonly share: (report: string) => void;
}

interface SimulatedSignals {
  readonly journal: SignalJournal;
  readonly signals: readonly PanelAction[];
  readonly commands: readonly PanelAction[];
}

function developerPanel({ journal, signals, commands }: SimulatedSignals, diagnostic: DiagnosticTools): DeveloperEntry['Panel'] {
  return function Panel({ onBack }) {
    const [showsDiagnostic, setShowsDiagnostic] = useState(false);
    if (showsDiagnostic) {
      return <BeaconDiagnosticPanel session={diagnostic.session} share={diagnostic.share} onBack={() => setShowsDiagnostic(false)} />;
    }
    const tools = [{ label: 'Diagnostic balises', run: () => setShowsDiagnostic(true) }];
    return <SimulatedSignalsPanel journal={journal} tools={tools} signals={signals} commands={commands} onBack={onBack} />;
  };
}

export const simulatedToolkit: DeveloperToolkit = createSimulatedToolkit(() => Date.now());
