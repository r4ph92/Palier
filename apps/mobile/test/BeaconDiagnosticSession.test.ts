import { PLATFORM_BEACON_UUID } from '@palier/shared-types/beacons';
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

describe('BeaconDiagnosticSession', () => {
  it('ranges the platform UUID with Parking Démo major 1', () => {
    const { port, session } = setup();

    session.start();

    expect(port.commands).toEqual([`start ${PLATFORM_BEACON_UUID} 1`]);
    expect(session.snapshot().running).toBe(true);
  });

  it('does not start the module twice', () => {
    const { port, session } = setup();

    session.start();
    session.start();

    expect(port.commands).toHaveLength(1);
    expect(port.listenerCount()).toBe(2);
  });

  it('shows the nearest aisle of the latest callback', () => {
    const { port, session, at } = setup();
    session.start();

    port.range(at(1000), [{ minor: 1, accuracy: 3 }, { minor: 2, accuracy: 1 }]);

    expect(session.snapshot().nearestMinor).toBe(2);
  });

  it('passes survival after 3 minutes of callbacks every second', () => {
    const { port, session, at } = setup();
    session.start();
    for (let second = 1; second <= 180; second += 1) {
      port.range(at(second * 1000), [{ minor: 1 }]);
    }

    session.stop();

    expect(session.snapshot().survival).toMatchObject({ callbackCount: 180, longestGapMs: 1000, passed: true });
  });

  it('fails survival when callbacks keep coming but no beacon of the lot is heard', () => {
    const { port, session, at } = setup();
    session.start();
    port.range(at(1000), [{ minor: 1 }]);
    for (let second = 2; second <= 200; second += 1) {
      port.range(at(second * 1000), second % 2 === 0 ? [] : [{ proximity: 'unknown', accuracy: -1 }, { major: 2, minor: 4 }]);
    }

    session.stop();

    expect(session.snapshot().survival).toMatchObject({ callbackCount: 1, longestGapMs: 199_000, passed: false });
  });

  it('grows the gap against the clock while no callback arrives', () => {
    const { port, session, at } = setup();
    session.start();
    port.range(at(1000), [{ minor: 1 }]);

    at(25_000);
    session.refresh();

    expect(session.snapshot().survival?.longestGapMs).toBe(24_000);
  });

  it('stops the module and ignores callbacks after Arrêter', () => {
    const { port, session, at } = setup();
    session.start();
    at(5000);

    session.stop();
    port.range(at(6000), [{ minor: 2 }]);

    expect(port.commands.at(-1)).toBe('stop');
    expect(port.listenerCount()).toBe(0);
    expect(session.snapshot()).toMatchObject({ running: false, nearestMinor: null });
  });

  it('records a walk between "Ligne du milieu" and "Fin du passage"', () => {
    const { port, session, at } = setup();
    session.start();
    port.range(at(1000), [{ minor: 1 }]);
    at(2000);
    session.markMidline();
    port.range(at(4000), [{ minor: 2 }]);
    at(10_000);

    session.endWalk();

    expect(session.snapshot().walks.walks).toEqual([{ fromMinor: 1, toMinor: 2, switchDelayMs: 2000, switchedBack: false, passed: true }]);
    expect(session.snapshot().midlineAt).toBeNull();
  });

  it('ignores "Fin du passage" without a midline and a second midline before the end', () => {
    const { session, at } = setup();
    session.start();
    session.endWalk();
    at(2000);
    session.markMidline();
    at(3000);

    session.markMidline();

    expect(session.snapshot().midlineAt).toBe(START + 2000);
    expect(session.snapshot().walks.walks).toHaveLength(0);
  });

  it('starts a fresh measurement after a stop', () => {
    const { port, session, at } = setup();
    session.start();
    port.range(at(1000), [{ minor: 1 }]);
    session.stop();

    at(60_000);
    session.start();

    expect(session.snapshot()).toMatchObject({ startedAt: START + 60_000, nearestMinor: null });
    expect(session.snapshot().survival?.callbackCount).toBe(0);
  });

  it('exports the verdicts, every walk and every raw callback with milliseconds', async () => {
    const { port, session, at } = setup();
    session.start();
    port.status(at(500), 'Écran verrouillé');
    port.range(at(1250), [{ minor: 1, proximity: 'near', accuracy: 1.04, rssi: -61 }, { major: 2, minor: 9, proximity: 'far', accuracy: 6, rssi: -88 }]);
    at(2000);
    session.markMidline();
    port.range(at(3000), [{ minor: 0, proximity: 'immediate', accuracy: 0.4, rssi: -50 }]);
    at(9000);
    session.endWalk();
    session.stop();

    const lines = (await session.report()).split('\n');

    expect(lines.slice(0, 5)).toEqual([
      'Palier — diagnostic balises (#14)',
      `UUID ${PLATFORM_BEACON_UUID}, major 1`,
      'Survie : échouée, 2 rappels avec balise en 9,0 s, plus grand écart 6,0 s',
      'Passages réussis : 0 sur 1',
      '  Passage 1 : échoué, minor 1 → aucune allée, aucun changement',
    ]);
    expect(lines).toContain('14:00:00.500  Écran verrouillé');
    expect(lines).toContain('14:00:01.250  Rappel : 1/1 near 1.0 m -61 dBm, 2/9 far 6.0 m -88 dBm → minor 1');
    expect(lines).toContain('14:00:03.000  Rappel : 1/0 immediate 0.4 m -50 dBm → voie de sortie');
  });

  it('logs a module that refuses to start', async () => {
    const { port, session } = setup();
    port.failure = new Error('Invalid beacon UUID');

    session.start();
    await Promise.resolve();

    expect(session.snapshot().recentLines.map((line) => line.text).slice(0, 2)).toEqual(['Session arrêtée', 'Échec du démarrage : Invalid beacon UUID']);
    expect(session.snapshot().running).toBe(false);
    expect(port.listenerCount()).toBe(0);
  });

  it('says in the report when the oldest lines were dropped', async () => {
    const { port, session, at } = setup();
    session.start();
    for (let index = 1; index <= 4001; index += 1) {
      port.range(at(index * 1000), [{ minor: 1 }]);
    }

    const report = await session.report();

    expect(report).toContain('2 lignes les plus anciennes tronquées ; les verdicts comptent toute la session');
    expect(report).not.toContain('Session démarrée');
  });

  it('reads a callback with no beacon as no aisle', () => {
    const { port, session, at } = setup();
    session.start();

    port.range(at(1000), []);

    expect(session.snapshot().nearestMinor).toBeNull();
    expect(session.snapshot().recentLines[0]?.text).toBe('Rappel : aucune balise → aucune allée');
  });
});
