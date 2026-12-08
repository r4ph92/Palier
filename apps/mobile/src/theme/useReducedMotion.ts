import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// Starts reduced until iOS answers, so nothing moves before the setting is known.
export function useReducedMotion() {
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let active = true;
    const change = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    void AccessibilityInfo.isReduceMotionEnabled().catch(() => true).then((enabled) => {
      if (active) setReduceMotion(enabled);
    });
    return () => { active = false; change.remove(); };
  }, []);
  return reduceMotion;
}
