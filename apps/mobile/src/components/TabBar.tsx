import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { i18n } from '../i18n/i18n';
import { useColors } from '../theme/useColors';
import { MINIMUM_TOUCH_TARGET } from '../theme/tokens';
import { TabIcon } from './TabIcon';

export type Tab = 'lots' | 'scan' | 'account';
export type TabLabels = Partial<Record<Tab, string>>;

const TABS: readonly Tab[] = ['lots', 'scan', 'account'];
// Like the system tab bar, labels grow a little with Dynamic Type, then shrink to fit on one line.
const TAB_LABEL_MAX_FONT_SCALE = 1.4;
// Three tabs share the width: any side padding comes out of the label, which would then shrink below 16 pt.
const TAB_SIDE_PADDING = 0;

interface TabBarProps {
  readonly selected: Tab;
  readonly onSelect: (tab: Tab) => void;
  // A tab whose content changes name (the scan tab while a session is current) gives its label here; it is still the same tab.
  readonly labels?: TabLabels;
}

export function TabBar({ selected, onSelect, labels = {} }: TabBarProps) {
  const colors = useColors();
  return (
    <SafeAreaView edges={['bottom']} style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.line }]}>
      <View accessibilityRole="tablist" style={styles.row}>
        {TABS.map((tab) => (
          <TabButton tab={tab} key={tab} label={labels[tab] ?? i18n.t(`tabs.${tab}`)} isSelected={tab === selected} onPress={() => onSelect(tab)} />
        ))}
      </View>
    </SafeAreaView>
  );
}

function TabButton({ tab, label, isSelected, onPress }: { readonly tab: Tab; readonly label: string; readonly isSelected: boolean; readonly onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="tab" accessibilityState={{ selected: isSelected }} onPress={onPress} style={styles.tab}>
      {isSelected ? <View testID="selected-tab-mark" style={[styles.mark, { backgroundColor: colors.sunken }]} /> : null}
      <TabIcon tab={tab} color={isSelected ? colors.accent : colors.muted} />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={TAB_LABEL_MAX_FONT_SCALE}
        style={[styles.label, isSelected ? styles.selected : null, { color: isSelected ? colors.accent : colors.muted }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', padding: 6, gap: 4 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: MINIMUM_TOUCH_TARGET + 10, paddingHorizontal: TAB_SIDE_PADDING },
  label: { fontSize: 12, fontWeight: '500' },
  selected: { fontWeight: '600' },
  mark: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 27 },
});
