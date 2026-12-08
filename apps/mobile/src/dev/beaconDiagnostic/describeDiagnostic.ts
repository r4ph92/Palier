import { EXIT_LANE_MINOR } from '@palier/shared-types/beacons';
import type { RangedBeacon } from '../../positioning/nearestAisle';
import type { SurvivalVerdict } from './survivalVerdict';
import type { WalksVerdict } from './walkVerdict';

// French wording of the diagnostic screen and of its export.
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

export function describeBeacons(beacons: readonly RangedBeacon[]): string {
  if (beacons.length === 0) {
    return 'aucune balise';
  }
  return beacons
    .map((beacon) => `${beacon.major}/${beacon.minor} ${beacon.proximity} ${beacon.accuracy.toFixed(1)} m ${beacon.rssi} dBm`)
    .join(', ');
}

export function seconds(milliseconds: number): string {
  return `${(milliseconds / 1000).toFixed(1).replace('.', ',')} s`;
}

export function formatLine({ at, text }: { readonly at: number; readonly text: string }): string {
  return `${formatMoment(at)}  ${text}`;
}

function formatMoment(at: number): string {
  const moment = new Date(at);
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  return `${pad(moment.getHours())}:${pad(moment.getMinutes())}:${pad(moment.getSeconds())}.${pad(moment.getMilliseconds(), 3)}`;
}
