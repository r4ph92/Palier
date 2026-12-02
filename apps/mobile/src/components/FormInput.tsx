import { useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { useColors } from '../theme/useColors';

export function FormInput({ style, onFocus, onBlur, ...props }: TextInputProps) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      {...props}
      selectionColor={colors.accent}
      placeholderTextColor={colors.muted}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={[styles.input, style, {
        backgroundColor: colors.surface, color: colors.ink,
        borderColor: focused ? colors.accent : colors.line,
      }]}
    />
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1.5, borderRadius: 14, minHeight: 52, paddingHorizontal: 16, paddingVertical: 12 },
});
