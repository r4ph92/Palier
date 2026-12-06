import type { ReactElement } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type TextStyle, type ViewStyle } from 'react-native';
import { i18n } from '../i18n/i18n';
import { NO_BREAK_SPACE } from '../i18n/spaces';
import { useColors } from '../theme/useColors';
import { useIsLargeText } from '../theme/useIsLargeText';
import { spacing } from '../theme/tokens';
import { typography } from '../theme/typography';

const INDICATOR_SIZE = 8;

interface FreeSpotCountProps {
  readonly count: number;
}

interface CountTextProps {
  readonly count: number;
}

interface CountLabelProps extends CountTextProps {
  readonly prefix?: string;
  readonly style?: TextStyle;
}

interface FullTextProps {
  readonly style: TextStyle;
}

interface CountLayout {
  readonly row: ViewStyle;
  readonly count: TextStyle;
  readonly CountText: (props: CountTextProps) => ReactElement;
}

export function FreeSpotCount({ count }: FreeSpotCountProps) {
  const colors = useColors();
  const indicatorColor = count > 0 ? colors.free : colors.danger;
  const layout = useIsLargeText() ? stackedLayout : sideBySideLayout;
  const indicatorOffset = useIndicatorOffset(count > 0 ? typography.countNumber.lineHeight : typography.countState.lineHeight);
  return (
    <View testID="free-spot-count" style={[styles.row, layout.row]}>
      <View testID="free-spot-indicator" style={[styles.indicator, { backgroundColor: indicatorColor, marginTop: indicatorOffset }]} />
      {count > 0 ? <layout.CountText count={count} /> : <FullText style={layout.count} />}
    </View>
  );
}

// Centres the square on the first line of the count, whose height grows with the text size.
function useIndicatorOffset(firstLineHeight: number): number {
  const { fontScale } = useWindowDimensions();
  return (firstLineHeight * fontScale - INDICATOR_SIZE) / 2;
}

function SideBySideCountText({ count }: CountTextProps) {
  return (
    <Text style={sideBySideStyles.count}>
      <CountNumber count={count} />
      <CountLabel count={count} prefix={NO_BREAK_SPACE} />
    </Text>
  );
}

// The label is its own Text so a wrapped second line keeps the label's line height, not the number's.
function StackedCountText({ count }: CountTextProps) {
  return (
    <View style={styles.stackedCount}>
      <CountNumber count={count} />
      <CountLabel count={count} style={stackedStyles.count} />
    </View>
  );
}

function CountNumber({ count }: CountTextProps) {
  const colors = useColors();
  return <Text style={[typography.countNumber, { color: colors.ink }]}>{count}</Text>;
}

function CountLabel({ count, prefix = '', style }: CountLabelProps) {
  const colors = useColors();
  return (
    <Text style={[style, typography.countLabel, { color: colors.muted }]}>
      {prefix}
      {i18n.t('home.freeSpotsLabel', { count })}
    </Text>
  );
}

function FullText({ style }: FullTextProps) {
  const colors = useColors();
  return (
    <Text style={[style, typography.countState, { color: colors.ink }]} accessibilityLabel={i18n.t('home.fullAccessibilityLabel')}>
      {i18n.t('home.full')}
    </Text>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.small },
  stackedCount: { flexShrink: 1, flexDirection: 'row', alignItems: 'baseline', gap: spacing.extraSmall },
  indicator: { width: INDICATOR_SIZE, height: INDICATOR_SIZE },
});

const sideBySideStyles = StyleSheet.create({
  row: { flexShrink: 1 },
  count: { flexShrink: 1, textAlign: 'right' },
});

const stackedStyles = StyleSheet.create({
  row: { alignSelf: 'stretch' },
  count: { flexShrink: 1, textAlign: 'left' },
});

const sideBySideLayout: CountLayout = { ...sideBySideStyles, CountText: SideBySideCountText };
const stackedLayout: CountLayout = { ...stackedStyles, CountText: StackedCountText };
