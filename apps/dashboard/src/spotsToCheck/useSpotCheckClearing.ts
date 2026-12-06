import type { DashboardSpotsToCheck, DashboardSpotToCheck } from '@palier/shared-types';
import { dashboardClient } from '../api/dashboardClient.ts';
import { type Refusal } from '../api/followUpRefusal.ts';
import { type FlaggedListConfig, useFlaggedRowAction } from '../flaggedList/useFlaggedRowAction.ts';
import { checkButtonId, SPOT_CHECK_STATUS_ID } from './spotCheckIds.ts';

export interface RowRefusal extends Refusal {
  readonly spotId: string;
  readonly spotNumber: string;
}

export interface SpotCheckClearing {
  readonly spots: readonly DashboardSpotToCheck[];
  // The spot being cleared; its row shows the busy state and no other row accepts a click meanwhile.
  readonly clearingId: string | null;
  // Its number, for the status line while the request runs.
  readonly clearingNumber: string | null;
  readonly refusal: RowRefusal | null;
  // The spot cleared last, for the status line; any later click forgets it.
  readonly clearedNumber: string | null;
  // A refusal whose row the reloaded list no longer has, such as a spot retired meanwhile: the page says it in the status line instead.
  readonly listRefusal: Refusal | null;
  readonly clear: (spot: DashboardSpotToCheck) => Promise<void>;
  // Turning the page leaves a refused row behind, so its reason goes too.
  readonly forgetRefusal: () => void;
}

function configOf(lotId: string, initial: DashboardSpotsToCheck): FlaggedListConfig<DashboardSpotToCheck, DashboardSpotsToCheck> {
  return {
    initial: initial.spots,
    idOf: ({ spotId }) => spotId,
    rowsOf: ({ spots }) => spots,
    reload: async () => (await dashboardClient.spotsToCheck(lotId)).spots,
    outOfDateCodes: ['LOT_BUSY', 'SPOT_NOT_FOUND'],
    notFoundCode: 'SPOT_NOT_FOUND',
    goneRefusal: (spot, values) => ({ code: 'SPOT_TO_CHECK_GONE', values: { ...values, number: spot.number } }),
    focusIdOf: checkButtonId,
    emptyFocusId: SPOT_CHECK_STATUS_ID,
  };
}

function rowRefusalOf(refusal: { readonly row: DashboardSpotToCheck } & Refusal | null): RowRefusal | null {
  return refusal === null ? null : { code: refusal.code, values: refusal.values, spotId: refusal.row.spotId, spotNumber: refusal.row.number };
}

export function useSpotCheckClearing(lotId: string, initial: DashboardSpotsToCheck): SpotCheckClearing {
  const action = useFlaggedRowAction(configOf(lotId, initial));
  const clear = (spot: DashboardSpotToCheck) => action.run(spot, () => dashboardClient.clearSpotCheck(lotId, spot.spotId));
  return {
    spots: action.rows,
    clearingId: action.busy?.spotId ?? null,
    clearingNumber: action.busy?.number ?? null,
    refusal: rowRefusalOf(action.refusal),
    clearedNumber: action.done?.number ?? null,
    listRefusal: action.listRefusal,
    clear,
    forgetRefusal: action.forgetRefusal,
  };
}
