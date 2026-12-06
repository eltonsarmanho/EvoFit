import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '@/theme/use-theme';

type ButtonProps = {
  label: string;
  onPress: () => void;
  /** Shows an indicator and blocks the tap (also reported as busy to screen readers). */
  loading?: boolean;
  disabled?: boolean;
  /** `destructive` is the secondary, outlined style for irreversible actions. */
  variant?: 'primary' | 'destructive';
};

export function Button({ label, onPress, loading = false, disabled = false, variant = 'primary' }: ButtonProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const blocked = disabled || loading;
  const destructive = variant === 'destructive';
  const tint = destructive ? colors.danger : colors.onPrimary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: blocked, busy: loading }}
      disabled={blocked}
      onPress={onPress}
      style={[
        styles.base,
        {
          backgroundColor: destructive ? 'transparent' : colors.primary,
          borderColor: destructive ? colors.danger : colors.primary,
          borderWidth: 1,
          borderRadius: radius.md,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.lg,
          gap: spacing.sm,
          opacity: blocked ? 0.6 : 1,
        },
      ]}>
      {loading ? <ActivityIndicator testID="button-loading" color={tint} /> : null}
      <Text style={[typography.body, styles.label, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  label: { fontWeight: '600' },
});
