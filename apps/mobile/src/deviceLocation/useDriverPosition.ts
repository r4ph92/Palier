import type { GeoPosition } from '@palier/shared-types';
import { useEffect, useState } from 'react';
import { watchDriverPosition } from './watchDriverPosition';

export function useDriverPosition(): GeoPosition | null {
  const [position, setPosition] = useState<GeoPosition | null>(null);
  useEffect(() => watchDriverPosition(setPosition), []);
  return position;
}
