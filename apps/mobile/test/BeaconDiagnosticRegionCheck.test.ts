import { BeaconDiagnosticSession } from '../src/dev/beaconDiagnostic/BeaconDiagnosticSession';
import { FakeBeaconDiagnosticPort } from './fakeBeaconDiagnosticPort';

const START = new Date(2026, 11, 1, 14, 0, 0).getTime();

function setup() {
  let clock = START;
  const port = new FakeBeaconDiagnosticPort();
  const session = new BeaconDiagnosticSession(port, () => clock);
  return {
    port,
    session,
    at: (offsetMs: number) => {
      clock = START + offsetMs;
      return clock;
    },
  };
}

// The region exit check of the #14 report: stop keeping the app alive, and keep the region events in the export.
describe('BeaconDiagnosticSession region exit check', () => {
  it('stops keeping the app alive once, while the session runs', () => {
    const { port, session } = setup();
    session.start();

    session.stopKeepAlive();
    session.stopKeepAlive();

    expect(port.commands.slice(1)).toEqual(['stopKeepAlive']);
    expect(session.snapshot()).toMatchObject({ running: true, keepingAlive: false });
  });

  it('does not stop keeping alive without a session', () => {
    const { port, session } = setup();

    session.stopKeepAlive();

    expect(port.commands).toEqual([]);
    expect(session.snapshot().keepingAlive).toBe(false);
  });

  it('keeps the app alive again after a new start', () => {
    const { session } = setup();
    session.start();
    session.stopKeepAlive();
    session.stop();

    session.start();

    expect(session.snapshot().keepingAlive).toBe(true);
  });

  it('logs a module that fails to stop keeping alive', async () => {
    const { port, session } = setup();
    session.start();
    port.stopKeepAlive = () => Promise.reject(new Error('no ranger'));

    session.stopKeepAlive();
    await Promise.resolve();

    expect(session.snapshot().recentLines[0]?.text).toBe('Échec du arrêt de la localisation : no ranger');
    expect(session.snapshot().keepingAlive).toBe(true);
  });

  it('measures survival up to the moment the keep-alive was stopped', () => {
    const { port, session, at } = setup();
    session.start();
    for (let second = 1; second <= 180; second += 1) {
      port.range(at(second * 1000), [{ minor: 1 }]);
    }
    session.stopKeepAlive();

    at(600_000);
    session.stop();

    expect(session.snapshot().survival).toMatchObject({ durationMs: 180_000, longestGapMs: 1000, passed: true });
  });

  it('ends the report with the journal the module kept in a file', async () => {
    const { port, session } = setup();
    port.journal = [
      { at: START + 61_000, text: 'Localisation en arrière-plan arrêtée, surveillance de région maintenue' },
      { at: START + 400_250, text: 'Sortie de la région (app en arrière-plan)' },
    ];
    session.start();

    const lines = (await session.report()).split('\n');

    expect(lines.slice(-3)).toEqual([
      'Journal natif (persistant)',
      '14:01:01.000  Localisation en arrière-plan arrêtée, surveillance de région maintenue',
      '14:06:40.250  Sortie de la région (app en arrière-plan)',
    ]);
  });

  it('exports the native journal without a session, as after iOS relaunched the app', async () => {
    const { port, session } = setup();
    port.journal = [{ at: START, text: 'App relancée par iOS (localisation)' }];

    const report = await session.report();

    expect(report).toContain('Survie : aucune session');
    expect(report).toContain('14:00:00.000  App relancée par iOS (localisation)');
  });

  it('says when the native journal is empty', async () => {
    const { session } = setup();

    expect(await session.report()).toContain('Journal natif (persistant) : vide');
  });

  it('still exports the session log when the native journal cannot be read', async () => {
    const { port, session, at } = setup();
    port.journalFailure = new Error('file locked');
    session.start();
    port.range(at(1000), [{ minor: 1 }]);

    const report = await session.report();

    expect(report).toContain('Rappel : 1/1 near 2.0 m -70 dBm → minor 1');
    expect(report).toContain('Journal natif illisible : file locked');
  });
});
