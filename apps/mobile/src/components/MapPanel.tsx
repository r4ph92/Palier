import { useReducedMotion } from '../theme/useReducedMotion';
import { useMemo, useState, type ReactNode } from 'react';
import { LayoutAnimation, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { i18n } from '../i18n/i18n';
import { useColors } from '../theme/useColors';

const heights = ['24%', '57%', '90%'] as const;

export function MapPanel({ map, children }: { map: ReactNode; children: ReactNode }) {
  const colors = useColors();
  const [position, setPosition] = useState(1);
  const controls = usePanelControls(setPosition);
  return <View style={styles.page}>
    {map}
    <View style={[styles.panel, { backgroundColor: colors.canvas, height: heights[position] }]}>
      <View {...controls.pan.panHandlers}>
        <Pressable accessibilityRole="adjustable" accessibilityLabel={i18n.t('home.title')}
          accessibilityValue={{ min: 1, max: 3, now: position + 1 }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) => controls.move(nativeEvent.actionName === 'increment' ? 1 : -1)}
          onPress={() => controls.move(position === 2 ? -2 : 1)} style={styles.handle}>
          <View style={[styles.grabber, { backgroundColor: colors.muted }]} />
        </Pressable>
      </View>
      {children}
    </View>
  </View>;
}

function usePanelControls(setPosition: React.Dispatch<React.SetStateAction<number>>) {
  const reduced = useReducedMotion();
  return useMemo(() => {
    function move(step: number) {
      if (!reduced) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setPosition(current => Math.max(0, Math.min(2, current + step)));
    }
    const pan = PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) => Math.abs(gesture.dy) > 8,
      onPanResponderRelease: (_, { dy }) => {
        if (Math.abs(dy) > 20) move(dy < 0 ? 1 : -1);
      },
    });
    return { move, pan };
  }, [reduced, setPosition]);
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  panel: { borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -24, overflow: 'hidden', boxShadow: '0 -3px 18px #00000018' },
  handle: { height: 44, alignItems: 'center', justifyContent: 'center' },
  grabber: { width: 40, height: 5, borderRadius: 3, opacity: 0.42 },
});
