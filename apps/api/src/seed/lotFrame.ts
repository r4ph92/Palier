import type { GeoPosition } from '@palier/shared-types';

// A lot measured on site in metres: along runs with the rows toward the bearing, across toward bearing + 90° (decision 064).
export interface LotFrame {
  readonly origin: GeoPosition;
  readonly bearingDegrees: number;
}

export interface FramePoint {
  readonly across: number;
  readonly along: number;
}

const METRES_PER_DEGREE_OF_LATITUDE = 111_320;
// Seven decimals of a degree is about a centimetre, finer than any painted line.
const DEGREE_DECIMALS = 7;

export function geoPositionOf(frame: LotFrame, { across, along }: FramePoint): GeoPosition {
  const bearing = radiansOf(frame.bearingDegrees);
  const east = along * Math.sin(bearing) + across * Math.cos(bearing);
  const north = along * Math.cos(bearing) - across * Math.sin(bearing);
  const metresPerDegreeOfLongitude = METRES_PER_DEGREE_OF_LATITUDE * Math.cos(radiansOf(frame.origin.latitude));
  return {
    latitude: roundedDegrees(frame.origin.latitude + north / METRES_PER_DEGREE_OF_LATITUDE),
    longitude: roundedDegrees(frame.origin.longitude + east / metresPerDegreeOfLongitude),
  };
}

export function metresBetween(first: FramePoint, second: FramePoint): number {
  return Math.hypot(first.across - second.across, first.along - second.along);
}

function radiansOf(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function roundedDegrees(degrees: number): number {
  return Number(degrees.toFixed(DEGREE_DECIMALS));
}
