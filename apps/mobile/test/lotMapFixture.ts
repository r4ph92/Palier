import type { GeoPosition, LotMap, MapSpot } from '@palier/shared-types';
import { projectionAround } from '../src/lotMaps/geoProjection';

export const LOT_ORIGIN: GeoPosition = { latitude: 46.0145656, longitude: -73.1483492 };

const projection = projectionAround(LOT_ORIGIN);

export function geoAt(x: number, y: number): GeoPosition {
  return projection.toGeo({ x, y });
}

// A U of lanes: up from the entrance at (0,0) to (0,50), across to (30,50), down to (30,0).
export const U_LANES: LotMap['lanes'] = {
  points: [geoAt(0, 0), geoAt(0, 50), geoAt(30, 50), geoAt(30, 0)],
  segments: [
    [0, 1],
    [1, 2],
    [2, 3],
  ],
  entrancePoint: 0,
};

// East of the down lane, driven into from x = 30, between y = 10 and 12.7.
export const SPOT_B1: MapSpot = {
  number: 'B-1',
  aisleCode: 'B',
  corners: [geoAt(30, 12.7), geoAt(30, 10), geoAt(35.5, 10), geoAt(35.5, 12.7)],
  isFree: false,
};

export const SPOT_A1: MapSpot = {
  number: 'A-1',
  aisleCode: 'A',
  corners: [geoAt(0, 40), geoAt(0, 37.3), geoAt(-5.5, 37.3), geoAt(-5.5, 40)],
  isFree: true,
};

export const U_LOT: LotMap = { spots: [SPOT_A1, SPOT_B1], lanes: U_LANES };
