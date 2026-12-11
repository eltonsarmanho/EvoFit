import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type ButtonProps = {
  label: string;
  onPress: () => void;
  /** Shows an indicator and blocks the tap (also reported as busy to screen readers). */
  loading?: boolean;
  disabled?: boolean;
  /** `destructive` is the secondary, outlined style for irreversible actions. */
  variant?: 'primary' | 'destructive';
  /** Tells apart buttons with the same label on one screen, for the screen reader. */
  hint?: string;
};

export function Button({ label, onPress, loading = false, disabled = false, variant = 'primary', hint }: ButtonProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const blocked = disabled || loading;
  const destructive = variant === 'destructive';
  // The outline adds to the box, so the padding gives it back: both variants keep the same size (DUNS-05).
  const border = destructive ? 1 : 0;
  const tint = destructive ? colors.danger : colors.onPrimary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: blocked, busy: loading }}
      disabled={blocked}
      onPress={onPress}
      style={[
        styles.base,
        {
          backgroundColor: destructive ? 'transparent' : colors.primary,
          borderColor: colors.danger,
          borderWidth: border,
          borderRadius: radius.md,
          paddingVertical: spacing.md - border,
          paddingHorizontal: spacing.lg - border,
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
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: minTouch },
  // A long label wraps instead of leaving the button (large font).
  label: { fontFamily: fonts.textSemibold, flexShrink: 1, textAlign: 'center' },
});
