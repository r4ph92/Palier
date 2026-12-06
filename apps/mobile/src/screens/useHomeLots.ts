import type { LotsClient } from '../api/LotsClient';
import { usePlaceholderVisibility } from '../components/usePlaceholderVisibility';
import type { DeviceLocationClient } from '../deviceLocation/DeviceLocationClient';
import { useLots, type LotsController, type LotsState } from '../lots/useLots';

const LOADING: LotsState = { status: 'loading' };

export interface HomeLots {
  readonly controller: LotsController;
  readonly arePlaceholdersVisible: boolean;
}

// An answer that arrives while the placeholders must stay on screen waits behind them.
export function useHomeLots(lotsClient: LotsClient, locationClient: DeviceLocationClient): HomeLots {
  const controller = useLots(lotsClient, locationClient);
  const arePlaceholdersVisible = usePlaceholderVisibility(controller.state.status === 'loading');
  const state = arePlaceholdersVisible ? LOADING : controller.state;
  return { controller: { ...controller, state }, arePlaceholdersVisible };
}
