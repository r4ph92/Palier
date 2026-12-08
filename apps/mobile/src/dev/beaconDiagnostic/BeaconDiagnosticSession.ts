import { PLATFORM_BEACON_UUID } from '@palier/shared-types/beacons';
import type { BeaconDiagnosticPort, RangingEvent, StatusEvent, Subscription } from './beaconDiagnosticPort';
import { describeBeacons, describeMinor, describeSurvival, describeWalks, formatLine, seconds } from './describeDiagnostic';
import { nearestAisle } from '../../positioning/nearestAisle';
import { survivalVerdict, type SurvivalVerdict } from './survivalVerdict';
import { walksVerdict, type AisleReading, type Walk, type WalksVerdict } from './walkVerdict';

// The demo beacons of #14 broadcast Parking Démo's major; the walks go from aisle minor 1 to aisle minor 2.
export const DIAGNOSTIC_MAJOR = 1;
export const DIAGNOSTIC_WALK = { fromMinor: 1, toMinor: 2 } as const;

// About an hour of callbacks at one per second; a forgotten session stops growing instead of exhausting memory.
const MAX_LINES = 4000;
const RECENT_LINES = 50;

export interface DiagnosticLine {
  readonly id: number;
  readonly at: number;
  readonly text: string;
}

export interface DiagnosticSnapshot {
  readonly running: boolean;
  // False once "Arrêter la localisation en arrière-plan" was tapped: only region monitoring goes on.
  readonly keepingAlive: boolean;
  readonly startedAt: number | null;
  readonly nearestMinor: number | null;
  readonly midlineAt: number | null;
  readonly survival: SurvivalVerdict | null;
  readonly walks: WalksVerdict;
  // Newest first; the export carries every line.
  readonly recentLines: readonly DiagnosticLine[];
}

export class BeaconDiagnosticSession {
  private readonly port: BeaconDiagnosticPort;
  private readonly now: () => number;
  private readonly listeners = new Set<() => void>();
  private subscriptions: Subscription[] = [];
  private startedAt: number | null = null;
  private stoppedAt: number | null = null;
  private midlineAt: number | null = null;
  private keepAliveStoppedAt: number | null = null;
  private callbackTimes: number[] = [];
  private readings: AisleReading[] = [];
  private walks: Walk[] = [];
  private lines: DiagnosticLine[] = [];
  private droppedLines = 0;
  private nextLineId = 0;
  private current: DiagnosticSnapshot;

  constructor(port: BeaconDiagnosticPort, now: () => number) {
    this.port = port;
    this.now = now;
    this.current = this.computeSnapshot();
  }

  start(): void {
    if (this.isRunning()) {
      return;
    }
    const at = this.now();
    this.resetMeasurements(at);
    this.subscriptions = [
      this.port.addListener('onRanging', (event) => this.onRanging(event)),
      this.port.addListener('onStatus', (event) => this.onStatus(event)),
    ];
    this.append(at, `Session démarrée : UUID ${PLATFORM_BEACON_UUID}, major ${DIAGNOSTIC_MAJOR}`);
    this.port.start(PLATFORM_BEACON_UUID, DIAGNOSTIC_MAJOR).catch((error: unknown) => {
      this.onCommandFailed('démarrage', error);
      this.stop();
    });
  }

  stop(): void {
    if (!this.isRunning()) {
      return;
    }
    this.port.stop().catch((error: unknown) => this.onCommandFailed('arrêt', error));
    this.subscriptions.forEach((subscription) => subscription.remove());
    this.subscriptions = [];
    this.midlineAt = null;
    this.stoppedAt = this.now();
    this.append(this.stoppedAt, 'Session arrêtée');
  }

  // As after the presumption (#20): the app can be suspended, and only leaving the region should wake it.
  stopKeepAlive(): void {
    if (!this.isRunning() || this.keepAliveStoppedAt !== null) {
      return;
    }
    this.keepAliveStoppedAt = this.now();
    this.port.stopKeepAlive().catch((error: unknown) => {
      // The module still keeps the app alive: the button comes back so the check can be retried.
      this.keepAliveStoppedAt = null;
      this.onCommandFailed('arrêt de la localisation', error);
    });
    this.publish();
  }

  markMidline(): void {
    if (!this.isRunning() || this.midlineAt !== null) {
      return;
    }
    this.midlineAt = this.now();
    this.append(this.midlineAt, `Ligne du milieu (passage ${this.walks.length + 1})`);
  }

  endWalk(): void {
    if (!this.isRunning() || this.midlineAt === null) {
      return;
    }
    const endedAt = this.now();
    this.walks = [...this.walks, { midlineAt: this.midlineAt, endedAt }];
    this.midlineAt = null;
    this.append(endedAt, `Fin du passage ${this.walks.length}`);
  }

  snapshot = (): DiagnosticSnapshot => this.current;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  // Recomputes the survival verdict against the clock while the session runs, so a stalled ranging shows up live.
  refresh(): void {
    this.publish();
  }

  // Ends with the journal the module kept in a file: after iOS terminated and relaunched the app, it is the only log left.
  async report(): Promise<string> {
    const nativeJournal = await this.describeNativeJournal();
    const { survival, walks } = this.computeSnapshot();
    const header = [
      'Palier — diagnostic balises (#14)',
      `UUID ${PLATFORM_BEACON_UUID}, major ${DIAGNOSTIC_MAJOR}`,
      survival === null ? 'Survie : aucune session' : `Survie : ${describeSurvival(survival)}`,
      `Passages réussis : ${describeWalks(walks)}`,
      ...walks.walks.map(
        (walk, index) =>
          `  Passage ${index + 1} : ${walk.passed ? 'réussi' : 'échoué'}, ${describeMinor(walk.fromMinor)} → ${describeMinor(walk.toMinor)}, ` +
          `${walk.switchDelayMs === null ? 'aucun changement' : `${seconds(walk.switchDelayMs)} après la ligne`}${walk.switchedBack ? ', retour en arrière' : ''}`,
      ),
      ...(this.droppedLines === 0 ? [] : [`${this.droppedLines} lignes les plus anciennes tronquées ; les verdicts comptent toute la session`]),
      '',
    ];
    return [...header, ...this.lines.map(formatLine), '', ...nativeJournal].join('\n');
  }

  private async describeNativeJournal(): Promise<string[]> {
    try {
      const events = await this.port.readJournal();
      return events.length === 0 ? ['Journal natif (persistant) : vide'] : ['Journal natif (persistant)', ...events.map(formatLine)];
    } catch (error) {
      return [`Journal natif illisible : ${error instanceof Error ? error.message : String(error)}`];
    }
  }

  private resetMeasurements(startedAt: number): void {
    this.startedAt = startedAt;
    this.stoppedAt = null;
    this.midlineAt = null;
    this.keepAliveStoppedAt = null;
    this.callbackTimes = [];
    this.readings = [];
    this.walks = [];
    this.lines = [];
    this.droppedLines = 0;
  }

  // Ranging stops on purpose with the keep-alive: survival is measured up to then.
  private survivalEnd(): number {
    return this.keepAliveStoppedAt ?? this.stoppedAt ?? this.now();
  }

  private isRunning(): boolean {
    return this.startedAt !== null && this.stoppedAt === null;
  }

  private onRanging(event: RangingEvent): void {
    const minor = nearestAisle(event.beacons, DIAGNOSTIC_MAJOR);
    // Screen locked, iOS keeps calling back once a second without a usable beacon of the lot: only a usable one proves ranging works.
    if (minor !== null) {
      this.callbackTimes.push(event.at);
    }
    this.readings.push({ at: event.at, minor });
    this.append(event.at, `Rappel : ${describeBeacons(event.beacons)} → ${describeMinor(minor)}`);
  }

  // Written to the log even after a stop, since a failed stop leaves the module ranging.
  private onCommandFailed(command: string, error: unknown): void {
    this.append(this.now(), `Échec du ${command} : ${error instanceof Error ? error.message : String(error)}`);
  }

  private onStatus(event: StatusEvent): void {
    this.append(event.at, event.text);
  }

  private append(at: number, text: string): void {
    this.lines.push({ id: this.nextLineId++, at, text });
    if (this.lines.length > MAX_LINES) {
      this.lines.shift();
      this.droppedLines += 1;
    }
    this.publish();
  }

  private publish(): void {
    this.current = this.computeSnapshot();
    this.listeners.forEach((listener) => listener());
  }

  private computeSnapshot(): DiagnosticSnapshot {
    const lastReading = this.readings.at(-1);
    return {
      running: this.isRunning(),
      keepingAlive: this.isRunning() && this.keepAliveStoppedAt === null,
      startedAt: this.startedAt,
      nearestMinor: lastReading === undefined ? null : lastReading.minor,
      midlineAt: this.midlineAt,
      survival: this.startedAt === null ? null : survivalVerdict(this.callbackTimes, this.startedAt, this.survivalEnd()),
      walks: walksVerdict(this.readings, this.walks, DIAGNOSTIC_WALK),
      recentLines: this.lines.slice(-RECENT_LINES).reverse(),
    };
  }
}
