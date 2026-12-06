import { EXIT_LANE_MINOR, PLATFORM_BEACON_UUID } from '@palier/shared-types/beacons';
import type { BeaconDiagnosticPort, RangingEvent, StatusEvent, Subscription } from './beaconDiagnosticPort';
import { nearestAisle, type RangedBeacon } from './nearestAisle';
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

  report(): string {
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
    return [...header, ...this.lines.map((line) => `${formatMoment(line.at)}  ${line.text}`)].join('\n');
  }

  private resetMeasurements(startedAt: number): void {
    this.startedAt = startedAt;
    this.stoppedAt = null;
    this.midlineAt = null;
    this.callbackTimes = [];
    this.readings = [];
    this.walks = [];
    this.lines = [];
    this.droppedLines = 0;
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
      startedAt: this.startedAt,
      nearestMinor: lastReading === undefined ? null : lastReading.minor,
      midlineAt: this.midlineAt,
      survival: this.startedAt === null ? null : survivalVerdict(this.callbackTimes, this.startedAt, this.stoppedAt ?? this.now()),
      walks: walksVerdict(this.readings, this.walks, DIAGNOSTIC_WALK),
      recentLines: this.lines.slice(-RECENT_LINES).reverse(),
    };
  }
}

export function describeMinor(minor: number | null): string {
  if (minor === null) {
    return 'aucune allée';
  }
  return minor === EXIT_LANE_MINOR ? 'voie de sortie' : `minor ${minor}`;
}

export function describeSurvival(verdict: SurvivalVerdict): string {
  return (
    `${verdict.passed ? 'réussie' : 'échouée'}, ${verdict.callbackCount} rappels avec balise en ${seconds(verdict.durationMs)}, ` +
    `plus grand écart ${seconds(verdict.longestGapMs)}`
  );
}

export function describeWalks(verdict: WalksVerdict): string {
  return `${verdict.passedCount} sur ${verdict.walks.length}${verdict.passed ? ', critère atteint' : ''}`;
}

function describeBeacons(beacons: readonly RangedBeacon[]): string {
  if (beacons.length === 0) {
    return 'aucune balise';
  }
  return beacons
    .map((beacon) => `${beacon.major}/${beacon.minor} ${beacon.proximity} ${beacon.accuracy.toFixed(1)} m ${beacon.rssi} dBm`)
    .join(', ');
}

function seconds(milliseconds: number): string {
  return `${(milliseconds / 1000).toFixed(1).replace('.', ',')} s`;
}

function formatMoment(at: number): string {
  const moment = new Date(at);
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  return `${pad(moment.getHours())}:${pad(moment.getMinutes())}:${pad(moment.getSeconds())}.${pad(moment.getMilliseconds(), 3)}`;
}
