import { StyleSheet, View } from 'react-native';
import type { Tab } from './TabBar';

export function TabIcon({ tab, color }: { tab: Tab; color: string }) {
  const stroke = { borderColor: color };
  return <View accessible={false} style={styles.icon}>
    {tab === 'account' && <>
      <View style={[styles.head, stroke]} />
      <View style={[styles.shoulders, stroke]} />
    </>}
    {tab === 'lots' && <View style={[styles.pin, stroke]}><View style={[styles.dot, stroke]} /></View>}
    {tab === 'scan' && <>
      <View style={[styles.frame, stroke]} />
      <View style={[styles.beam, { backgroundColor: color }]} />
    </>}
  </View>;
}

const styles = StyleSheet.create({
  icon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', gap: 2 },
  pin: { width: 19, height: 19, marginBottom: 4, borderWidth: 2, borderRadius: 10, borderBottomRightRadius: 3, transform: [{ rotate: '45deg' }], alignItems: 'center', justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, borderWidth: 2 },
  head: { width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  shoulders: { width: 20, height: 9, borderWidth: 2, borderTopLeftRadius: 10, borderTopRightRadius: 10, borderRadius: 3 },
  frame: { width: 20, height: 20, borderRadius: 5, borderWidth: 2 },
  beam: { width: 12, height: 2, position: 'absolute' },
});
