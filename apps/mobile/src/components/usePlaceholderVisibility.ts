import { useEffect, useState } from 'react';

// A fast answer replaces the list before the placeholders would flash.
export const PLACEHOLDER_DELAY_MILLISECONDS = 300;
// Placeholders on screen stay at least this long, so the list never follows them in a flash.
export const PLACEHOLDER_MINIMUM_MILLISECONDS = 300;

type PlaceholderPhase = 'hidden' | 'shown' | 'shownLongEnough';

export function usePlaceholderVisibility(isLoading: boolean): boolean {
  const phase = usePlaceholderPhase(isLoading);
  return phase === 'shown' || (phase === 'shownLongEnough' && isLoading);
}

function usePlaceholderPhase(isLoading: boolean): PlaceholderPhase {
  const [phase, setPhase] = useState<PlaceholderPhase>('hidden');
  const [wasLoading, setWasLoading] = useState(isLoading);
  if (isLoading !== wasLoading) {
    setWasLoading(isLoading);
    if (isLoading) {
      setPhase('hidden');
    }
  }
  useEffect(() => afterDelay(isLoading && phase === 'hidden', PLACEHOLDER_DELAY_MILLISECONDS, () => setPhase('shown')), [isLoading, phase]);
  useEffect(() => afterDelay(phase === 'shown', PLACEHOLDER_MINIMUM_MILLISECONDS, () => setPhase('shownLongEnough')), [phase]);
  return phase;
}

function afterDelay(isWaiting: boolean, milliseconds: number, onElapsed: () => void): (() => void) | undefined {
  if (!isWaiting) {
    return undefined;
  }
  const timer = setTimeout(onElapsed, milliseconds);
  return () => clearTimeout(timer);
}
