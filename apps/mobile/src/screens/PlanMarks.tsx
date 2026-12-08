import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import type { AisleFrame, PlanArrow } from '../parkingSessions/planGeometry';
import { useColors } from '../theme/useColors';
import { useReducedMotion } from '../theme/useReducedMotion';

const ARROW_THICKNESS = 3;
const ARROW_HEAD_LENGTH = 12;
const ARROW_HEAD_HALF_WIDTH = 7;
export const RIPPLE_PLAYS = 3;
export const RIPPLE_MILLISECONDS = 900;
const RIPPLE_GROWTH = 1.08;

// A bar turned toward the assigned aisle, its point at the far end; drawn with views, no drawing library.
export function PlanArrowMark({ arrow }: { readonly arrow: PlanArrow }) {
  const colors = useColors();
  const { angle, ...position } = arrow;
  return (
    <View testID="PlanArrow" pointerEvents="none" style={[styles.arrow, position, { backgroundColor: colors.ink, transform: [{ rotate: angle }] }]}>
      <View style={[styles.arrowHead, { borderLeftColor: colors.ink }]} />
    </View>
  );
}

// Plays three times when the driver reaches the assigned aisle, then leaves the highlight alone; never with Reduce Motion.
export function ArrivalRipple({ frame }: { readonly frame: AisleFrame }) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const { progress, played } = useRipplePlays(reduceMotion);
  if (reduceMotion || played) return null;
  const position = { left: frame.left, top: frame.top, width: frame.width, height: frame.height };
  const fade = { opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }) };
  const growth = { transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, RIPPLE_GROWTH] }) }] };
  return <Animated.View testID="ArrivalRipple" pointerEvents="none" style={[styles.ripple, position, { borderColor: colors.ink }, fade, growth]} />;
}

function useRipplePlays(reduceMotion: boolean) {
  const [progress] = useState(() => new Animated.Value(0));
  const [played, setPlayed] = useState(false);
  useEffect(() => {
    if (reduceMotion || played) return;
    const plays = Animated.loop(Animated.timing(progress, { toValue: 1, duration: RIPPLE_MILLISECONDS, useNativeDriver: true }), { iterations: RIPPLE_PLAYS });
    plays.start();
    // A timer, not the loop's end callback, so the ripple leaves even where the native driver never reports back.
    const end = setTimeout(() => setPlayed(true), RIPPLE_PLAYS * RIPPLE_MILLISECONDS);
    return () => {
      clearTimeout(end);
      plays.stop();
    };
  }, [progress, reduceMotion, played]);
  return { progress, played };
}

const styles = StyleSheet.create({
  arrow: { position: 'absolute', height: ARROW_THICKNESS, marginTop: -ARROW_THICKNESS / 2 },
  arrowHead: {
    position: 'absolute',
    right: -ARROW_HEAD_LENGTH / 2,
    top: ARROW_THICKNESS / 2 - ARROW_HEAD_HALF_WIDTH,
    borderLeftWidth: ARROW_HEAD_LENGTH,
    borderTopWidth: ARROW_HEAD_HALF_WIDTH,
    borderBottomWidth: ARROW_HEAD_HALF_WIDTH,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  ripple: { position: 'absolute', borderWidth: 3 },
});
