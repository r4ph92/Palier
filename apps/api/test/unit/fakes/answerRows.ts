export const ANSWER_SPOT_A1_ID = '00000000-0000-4000-8000-0000000003a1';
export const ANSWER_SPOT_B3_ID = '00000000-0000-4000-8000-0000000003b3';
export const ANSWER_AISLE_A_ID = '00000000-0000-4000-8000-0000000002a1';

export type AnsweringSessionRow = Record<string, unknown>;
export type AnsweredSpotRow = Record<string, unknown>;

// Every column lock-answering-session reads: a standard vehicle, asked where it parked, assigned A-1 and confirmed nowhere.
export function answeringSessionRow(overrides: AnsweringSessionRow = {}): AnsweringSessionRow {
  return {
    state: 'PARKED_UNCONFIRMED',
    assigned_spot_id: ANSWER_SPOT_A1_ID,
    assigned_aisle_id: ANSWER_AISLE_A_ID,
    assigned_spot_state: 'OCCUPIED',
    number: null,
    aisle_code: null,
    level_code: null,
    is_electric: false,
    has_accessible_permit: false,
    is_oversize: false,
    ...overrides,
  };
}

// Every column lock-answered-spot reads: the free B-3, without a reserved flag, held by nobody else and never reported by the session.
export function answeredSpotRow(overrides: AnsweredSpotRow = {}): AnsweredSpotRow {
  return {
    id: ANSWER_SPOT_B3_ID,
    aisle_id: ANSWER_AISLE_A_ID,
    state: 'AVAILABLE',
    number: 'B-3',
    aisle_code: 'B',
    level_code: 'P1',
    is_ev: false,
    is_accessible: false,
    is_oversize: false,
    held_by_other_session: false,
    reported_by_this_session: false,
    ...overrides,
  };
}
