import type { RefObject } from 'react';
import { Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { useColors } from '../theme/useColors';
import { MINIMUM_TOUCH_TARGET } from '../theme/tokens';
import { typography } from '../theme/typography';

export interface TextButtonProps {
  readonly label: string;
  readonly destructive?: boolean;
  readonly busyLabel?: string;
  readonly onPress: () => void;
  readonly isBusy?: boolean;
  // Names the button for VoiceOver when the shown word alone is ambiguous, like « Modifier » in a list.
  readonly accessibilityLabel?: string;
  // 'start' when the button begins a line, so a short label lines up with the text above it.
  readonly align?: 'start' | 'end';
  // Gives the button VoiceOver focus when it is attached to this ref.
  readonly focusRef?: RefObject<HostInstance | null> | undefined;
}

const BUSY_OPACITY = 0.6;

export function TextButton({ destructive = false, label, busyLabel = label, onPress, isBusy = false, accessibilityLabel, align = 'end', focusRef }: TextButtonProps) {
  const shownLabel = isBusy ? busyLabel : label;
  const longerLabel = busyLabel.length > label.length ? busyLabel : label;
  return (
    <Pressable
      ref={focusRef}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? shownLabel}
      accessibilityState={{ busy: isBusy }}
      disabled={isBusy}
      onPress={onPress}
      style={({ pressed }) => [styles.button, align === 'start' && styles.start, { opacity: isBusy || pressed ? BUSY_OPACITY : 1 }]}
    >
      <ButtonLabel destructive={destructive} shown={shownLabel} longest={longerLabel} align={align} />
    </Pressable>
  );
}

function ButtonLabel({ destructive, shown, longest, align }: { readonly destructive: boolean; readonly shown: string; readonly longest: string; readonly align: 'start' | 'end' }) {
  const colors = useColors();
  return (
    <View>
      <Text accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[typography.textButton, styles.widthKeeper]}>
        {longest}
      </Text>
      <Text style={[typography.textButton, styles.shownLabel, align === 'start' ? styles.labelStart : styles.labelEnd, { color: destructive ? colors.danger : colors.accent }]}>{shown}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    justifyContent: 'center',
    alignItems: 'flex-end',
    minHeight: MINIMUM_TOUCH_TARGET,
    minWidth: MINIMUM_TOUCH_TARGET,
  },
  widthKeeper: { opacity: 0 },
  start: { alignItems: 'flex-start' },
  shownLabel: { position: 'absolute' },
  labelStart: { left: 0 },
  labelEnd: { right: 0 },
});
