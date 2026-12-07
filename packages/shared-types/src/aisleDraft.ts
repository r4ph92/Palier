import { AISLE_MINOR_LIMITS, EXIT_LANE_CODE } from './beacons.ts';
import { AISLE_RECTANGLE_KEYS, GRID_CHECK_OF, type AisleRectangleKey } from './aisleRectangle.ts';
import type { DashboardErrorCode } from './dashboard.ts';
import { isValidDisplayText } from './displayText.ts';
import { fieldErrorsOf, isWholeNumberWithin, type FieldErrors } from './fieldErrors.ts';
import { isLatinCode } from './latinCode.ts';
import type { AisleRectangle } from './parkingSessions.ts';

export const AISLE_CODE_LENGTH = { minimum: 1, maximum: 10 } as const;

// An aisle drivers park in: its code, its beacon minor and its rectangle on the level's plan (decision 018).
export interface AisleDraft {
  readonly code: string;
  readonly beaconMinor: number;
  readonly rectangle: AisleRectangle;
}

// A request may leave the rectangle out: the rule then refuses it like a rectangle off the grid.
export interface AisleRequest extends Omit<AisleDraft, 'rectangle'> {
  readonly rectangle?: AisleRectangle | null;
}

// What an existing aisle's edit may change: its beacon minor stays, so the beacons on site keep answering it.
export type AisleEdit = Omit<AisleDraft, 'beaconMinor'>;

export type AisleDraftField = 'code' | 'beaconMinor' | AisleRectangleKey;

export type AisleDraftErrorCode = Extract<DashboardErrorCode, 'AISLE_CODE_INVALID' | 'AISLE_CODE_RESERVED' | 'AISLE_MINOR_INVALID' | 'AISLE_RECTANGLE_INVALID'>;

export type AisleDraftErrors = FieldErrors<AisleDraftField, AisleDraftErrorCode>;

// Minor 0 is the exit lane's, which the platform creates itself; an aisle takes 1 to 65 535.
// The one rule for a new aisle, applied by the dashboard before sending and by the API before writing.
export function aisleDraftErrors({ code, beaconMinor, rectangle }: AisleDraft): AisleDraftErrors {
  return fieldErrorsOf<AisleDraftField, AisleDraftErrorCode>([
    ['code', codeErrorOf(code)],
    ['beaconMinor', isWholeNumberWithin(beaconMinor, AISLE_MINOR_LIMITS) ? null : 'AISLE_MINOR_INVALID'],
    ...rectangleChecksOf(rectangle),
  ]);
}

// The same code and rectangle rules as a new aisle, so a rename or a redraw is refused with the same words.
export function aisleEditErrors({ code, rectangle }: AisleEdit): AisleDraftErrors {
  return fieldErrorsOf<AisleDraftField, AisleDraftErrorCode>([['code', codeErrorOf(code)], ...rectangleChecksOf(rectangle)]);
}

function rectangleChecksOf(rectangle: AisleRectangle): (readonly [AisleRectangleKey, AisleDraftErrorCode | null])[] {
  return AISLE_RECTANGLE_KEYS.map((key) => [key, GRID_CHECK_OF[key](rectangle[key]) ? null : 'AISLE_RECTANGLE_INVALID'] as const);
}

// The exit lane's code is reserved to it on every level, so no aisle a driver parks in can be read as the exit.
function codeErrorOf(code: string): AisleDraftErrorCode | null {
  if (!isValidDisplayText(code, AISLE_CODE_LENGTH) || !isLatinCode(code)) {
    return 'AISLE_CODE_INVALID';
  }
  return code === EXIT_LANE_CODE ? 'AISLE_CODE_RESERVED' : null;
}
