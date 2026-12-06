import type { AisleRectangle, DashboardLotMap, LevelOrderRequest } from '@palier/shared-types';
import { aisleDraftErrors, aisleEditErrors, type AisleDraft, type AisleEdit, type AisleRequest } from '@palier/shared-types/aisleDraft';
import { beaconBatteryErrors, type BeaconBatteryReading } from '@palier/shared-types/beaconBattery';
import { canonicalCodeOf } from '@palier/shared-types/displayText';
import { firstFieldError } from '@palier/shared-types/fieldErrors';
import { levelDraftErrors, type LevelDraft } from '@palier/shared-types/levelDraft';
import type { Clock } from '../time/Clock.ts';
import { DashboardRefusedError, type DashboardRefusalReason } from './DashboardRefusedError.ts';
import { LOT_MAP_WRITTEN, type LotMapRepository } from './LotMapRepository.ts';
import type { LotMapReason } from './lotMapMessages.ts';
import { lotMapViewOf } from './lotMapView.ts';
import type { MemberAisle } from './lotSpots.ts';
import { operatorIdOfMember, ownedLotOrNotFound, type MemberLot, type MemberOperators } from './memberOperator.ts';

export interface LotMapSources {
  readonly operators: MemberOperators;
  readonly maps: LotMapRepository;
  // Judges each battery reading's age at the moment of the read.
  readonly clock: Clock;
}

export interface MemberLevel extends MemberLot {
  readonly levelId: string;
}

export type OperatorWrite = (operatorId: string) => Promise<typeof LOT_MAP_WRITTEN | DashboardRefusalReason>;

export async function readLotMapOfMember(sources: LotMapSources, lot: MemberLot): Promise<DashboardLotMap> {
  return readOwnedLotMap(sources, await operatorIdOfMember(sources.operators, lot), lot.lotId);
}

// Each rule runs before any read, so a refused body says nothing about whether the lot exists.
export function addLevelOfMember(sources: LotMapSources, lot: MemberLot, draft: LevelDraft): Promise<DashboardLotMap> {
  const code = validatedLevelCode(draft);
  return changeLotMap(sources, lot, (operatorId) => sources.maps.addLevel(operatorId, lot.lotId, code));
}

export function reorderLevelsOfMember(sources: LotMapSources, lot: MemberLot, order: LevelOrderRequest): Promise<DashboardLotMap> {
  return changeLotMap(sources, lot, (operatorId) => sources.maps.reorderLevels(operatorId, lot.lotId, order));
}

export function addAisleOfMember(sources: LotMapSources, level: MemberLevel, request: AisleRequest): Promise<DashboardLotMap> {
  const aisle = validatedAisle(request);
  const placement = { lotId: level.lotId, levelId: level.levelId };
  return changeLotMap(sources, level, (operatorId) => sources.maps.addAisle(operatorId, placement, aisle));
}

// The rename keeps the level's id, so its aisles keep their minors and their place on the plan.
export function renameLevelOfMember(sources: LotMapSources, level: MemberLevel, draft: LevelDraft): Promise<DashboardLotMap> {
  const code = validatedLevelCode(draft);
  const placement = { lotId: level.lotId, levelId: level.levelId };
  return changeLotMap(sources, level, (operatorId) => sources.maps.renameLevel(operatorId, placement, code));
}

export function editAisleOfMember(sources: LotMapSources, aisle: MemberAisle, request: AisleEdit): Promise<DashboardLotMap> {
  const edit = validatedAisleEdit(request);
  const placement = { lotId: aisle.lotId, aisleId: aisle.aisleId };
  return changeLotMap(sources, aisle, (operatorId) => sources.maps.editAisle(operatorId, placement, edit));
}

// The server stamps the reading, so a technician's clock never makes a reading look newer or older than it is.
export function recordBeaconBatteryOfMember(sources: LotMapSources, aisle: MemberAisle, { percent }: BeaconBatteryReading): Promise<DashboardLotMap> {
  refuseFirstFieldError(beaconBatteryErrors({ percent }));
  const placement = { lotId: aisle.lotId, aisleId: aisle.aisleId };
  return changeLotMap(sources, aisle, (operatorId) => sources.maps.recordBeaconBattery(operatorId, placement, { percent, reportedAt: sources.clock() }));
}

// Answers the whole map after the change, so the page shows what was saved, in the saved order.
export async function changeLotMap(sources: LotMapSources, lot: MemberLot, write: OperatorWrite): Promise<DashboardLotMap> {
  const operatorId = await operatorIdOfMember(sources.operators, lot);
  const outcome = await write(operatorId);
  if (outcome !== LOT_MAP_WRITTEN) {
    throw new DashboardRefusedError(outcome);
  }
  return readOwnedLotMap(sources, operatorId, lot.lotId);
}

async function readOwnedLotMap({ maps, clock }: LotMapSources, operatorId: string, lotId: string): Promise<DashboardLotMap> {
  return lotMapViewOf(ownedLotOrNotFound(await maps.readLotMap(operatorId, lotId)), clock());
}

function validatedLevelCode({ code }: LevelDraft): string {
  const canonicalCode = canonicalCodeOf(code);
  refuseFirstFieldError(levelDraftErrors({ code: canonicalCode }));
  return canonicalCode;
}

function validatedAisle({ code, beaconMinor, rectangle }: AisleRequest): AisleDraft {
  if (rectangle === undefined || rectangle === null) {
    throw new DashboardRefusedError('AISLE_RECTANGLE_INVALID');
  }
  const aisle = { code: canonicalCodeOf(code), beaconMinor, rectangle: fourSidesOf(rectangle) };
  refuseFirstFieldError(aisleDraftErrors(aisle));
  return aisle;
}

function validatedAisleEdit({ code, rectangle }: AisleEdit): AisleEdit {
  const edit = { code: canonicalCodeOf(code), rectangle: fourSidesOf(rectangle) };
  refuseFirstFieldError(aisleEditErrors(edit));
  return edit;
}

// The four sides only, so map_polygon never stores a key the read boundary would refuse.
function fourSidesOf({ x, y, width, height }: AisleRectangle): AisleRectangle {
  return { x, y, width, height };
}

export function refuseFirstFieldError(errors: Partial<Readonly<Record<string, LotMapReason>>>): void {
  const refusal = firstFieldError(errors);
  if (refusal !== null) {
    throw new DashboardRefusedError(refusal);
  }
}
