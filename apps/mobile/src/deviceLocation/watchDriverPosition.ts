import type { GeoPosition } from '@palier/shared-types';
import * as Location from 'expo-location';

const DISTANCE_INTERVAL_METERS = 1;

// The lot plan follows the car while the guide is open; the permission was granted before the first scan.
export function watchDriverPosition(onPosition: (position: GeoPosition) => void): () => void {
  let subscription: Location.LocationSubscription | null = null;
  let stopped = false;
  void Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, distanceInterval: DISTANCE_INTERVAL_METERS }, ({ coords }) =>
    onPosition({ latitude: coords.latitude, longitude: coords.longitude }),
  )
    .then((started) => {
      subscription = started;
      if (stopped) {
        started.remove();
      }
    })
    .catch((error: unknown) => console.error('Watching the driver position failed', error));
  return () => {
    stopped = true;
    subscription?.remove();
  };
}
