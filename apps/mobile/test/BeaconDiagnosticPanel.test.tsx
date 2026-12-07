import { act, render, screen, userEvent, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createSimulatedToolkit } from '../src/dev/simulatedToolkit';
import { PositioningCore } from '../src/positioning/PositioningCore';
import { FakeBeaconDiagnosticPort } from './fakeBeaconDiagnosticPort';

const SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 393, height: 852 },
  insets: { top: 59, left: 0, right: 0, bottom: 34 },
};
const START = new Date(2026, 11, 1, 14, 0, 0).getTime();

async function renderDeveloperPanel(port: FakeBeaconDiagnosticPort | null) {
  let clock = START;
  const shared: string[] = [];
  const toolkit = createSimulatedToolkit(() => clock, { beaconDiagnostic: port, share: (report) => shared.push(report) });
  const { Panel } = toolkit.bind(new PositioningCore(toolkit.module));
  await render(
    <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
      <Panel onBack={() => undefined} />
    </SafeAreaProvider>,
  );
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Diagnostic balises' }));
  return {
    user,
    shared,
    setClock: (offsetMs: number) => {
      clock = START + offsetMs;
      return clock;
    },
  };
}

function button(name: string) {
  return screen.getByRole('button', { name });
}

describe('Beacon diagnostic panel', () => {
  it('opens from the developer panel', async () => {
    await renderDeveloperPanel(new FakeBeaconDiagnosticPort());

    expect(screen.getByTestId('BeaconDiagnosticPanel')).toBeOnTheScreen();
    expect(screen.getByText('Diagnostic balises')).toBeOnTheScreen();
  });

  it('says the native module is missing in a build without it', async () => {
    await renderDeveloperPanel(null);

    expect(screen.getByText(/Module natif absent/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Démarrer' })).not.toBeOnTheScreen();
  });

  it('keeps the walk and keep-alive buttons disabled before a session starts', async () => {
    await renderDeveloperPanel(new FakeBeaconDiagnosticPort());

    expect(button('Ligne du milieu')).toBeDisabled();
    expect(button('Fin du passage')).toBeDisabled();
    expect(button('Arrêter la localisation en arrière-plan')).toBeDisabled();
  });

  it('exports the native journal before any session, as after iOS relaunched the app', async () => {
    const port = new FakeBeaconDiagnosticPort();
    port.journal = [{ at: START + 5000, text: 'Sortie de la région (app en arrière-plan)' }];
    const { user, shared } = await renderDeveloperPanel(port);

    await user.press(button('Exporter le journal'));

    expect(shared).toHaveLength(1);
    expect(shared[0]).toContain('14:00:05.000  Sortie de la région (app en arrière-plan)');
  });

  it('stops keeping the app alive once, and keeps the session running', async () => {
    const port = new FakeBeaconDiagnosticPort();
    const { user } = await renderDeveloperPanel(port);
    await user.press(button('Démarrer'));

    await user.press(button('Arrêter la localisation en arrière-plan'));

    expect(port.commands.at(-1)).toBe('stopKeepAlive');
    expect(button('Arrêter la localisation en arrière-plan')).toBeDisabled();
    expect(button('Arrêter')).toBeOnTheScreen();
  });

  it('starts ranging and shows the nearest aisle of each callback', async () => {
    const port = new FakeBeaconDiagnosticPort();
    const { user, setClock } = await renderDeveloperPanel(port);

    await user.press(button('Démarrer'));
    await act(async () => port.range(setClock(1000), [{ minor: 2, accuracy: 0.8 }]));

    expect(port.commands).toHaveLength(1);
    expect(button('Arrêter')).toBeOnTheScreen();
    expect(within(screen.getByTestId('DiagnosticSummary')).getByText('Allée la plus proche : minor 2')).toBeOnTheScreen();
  });

  it('enables "Fin du passage" only after "Ligne du milieu"', async () => {
    const { user } = await renderDeveloperPanel(new FakeBeaconDiagnosticPort());
    await user.press(button('Démarrer'));

    await user.press(button('Ligne du milieu'));

    expect(button('Ligne du milieu')).toBeDisabled();
    expect(button('Fin du passage')).toBeEnabled();
  });

  it('counts a walk once "Fin du passage" is tapped', async () => {
    const port = new FakeBeaconDiagnosticPort();
    const { user, setClock } = await renderDeveloperPanel(port);
    await user.press(button('Démarrer'));
    await act(async () => port.range(setClock(1000), [{ minor: 1 }]));
    setClock(2000);
    await user.press(button('Ligne du milieu'));
    await act(async () => port.range(setClock(3000), [{ minor: 2 }]));
    setClock(8000);

    await user.press(button('Fin du passage'));

    expect(within(screen.getByTestId('DiagnosticSummary')).getByText('Passages réussis : 1 sur 1')).toBeOnTheScreen();
  });

  it('shares the full report', async () => {
    const port = new FakeBeaconDiagnosticPort();
    const { user, shared, setClock } = await renderDeveloperPanel(port);
    await user.press(button('Démarrer'));
    await act(async () => port.range(setClock(1000), [{ minor: 1 }]));

    await user.press(button('Exporter le journal'));

    expect(shared).toHaveLength(1);
    expect(shared[0]).toMatch(/^Palier — diagnostic balises \(#14\)/);
    expect(shared[0]).toContain('Rappel : 1/1 near 2.0 m -70 dBm → minor 1');
  });

  it('keeps the session running after going back to the signals panel and returning', async () => {
    const port = new FakeBeaconDiagnosticPort();
    const { user } = await renderDeveloperPanel(port);
    await user.press(button('Démarrer'));

    await user.press(button('Retour'));
    await user.press(button('Diagnostic balises'));

    expect(button('Arrêter')).toBeOnTheScreen();
    expect(port.commands).toHaveLength(1);
  });
});
