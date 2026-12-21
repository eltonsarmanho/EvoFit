import { Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '@/theme/use-theme';

export const STEP_SIZE = 52;

type StepButtonProps = { label: string; sign: string; disabled: boolean; onPress: () => void; size?: number };

/** The "−" or "+" beside a number the student adjusts. */
export function StepButton({ label, sign, disabled, onPress, size = STEP_SIZE }: StepButtonProps) {
  const { colors, radius, typography } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.step, { width: size, minHeight: size, borderColor: colors.borderStrong, borderRadius: radius.md, opacity: disabled ? 0.4 : 1 }]}>
      <Text style={[typography.heading, { color: colors.text }]}>{sign}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  step: { width: STEP_SIZE, minHeight: STEP_SIZE, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
