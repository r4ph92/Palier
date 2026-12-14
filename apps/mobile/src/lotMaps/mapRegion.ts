import type { GeoPosition, MapSpot } from '@palier/shared-types';

// A margin around the spots, so the lanes at the edge of the lot stay on screen.
const MARGIN_SHARE = 1.25;

export interface MapRegion {
  readonly latitude: number;
  readonly longitude: number;
  readonly latitudeDelta: number;
  readonly longitudeDelta: number;
}

export function regionAround(spots: readonly MapSpot[]): MapRegion {
  const corners = spots.flatMap(({ corners: spotCorners }) => spotCorners);
  const latitudes = corners.map(({ latitude }) => latitude);
  const longitudes = corners.map(({ longitude }) => longitude);
  return {
    latitude: middleOf(latitudes),
    longitude: middleOf(longitudes),
    latitudeDelta: spanOf(latitudes) * MARGIN_SHARE,
    longitudeDelta: spanOf(longitudes) * MARGIN_SHARE,
  };
}

export function centerOf(spot: MapSpot): GeoPosition {
  return {
    latitude: middleOf(spot.corners.map(({ latitude }) => latitude)),
    longitude: middleOf(spot.corners.map(({ longitude }) => longitude)),
  };
}

function middleOf(values: readonly number[]): number {
  return (Math.min(...values) + Math.max(...values)) / 2;
}

function spanOf(values: readonly number[]): number {
  return Math.max(...values) - Math.min(...values);
}
