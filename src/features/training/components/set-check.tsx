import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text } from 'react-native';

import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type SetCheckProps = {
  /** Zero-based position of the set; the label counts from 1. */
  index: number;
  checked: boolean;
  onToggle: () => void;
};

/** The tick of one set (TRAIN-09). */
export function SetCheck({ index, checked, onToggle }: SetCheckProps) {
  const { colors, radius, spacing, typography } = useTheme();

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={`Série ${index + 1}`}
      accessibilityState={{ checked }}
      onPress={onToggle}
      style={[
        styles.box,
        {
          borderRadius: radius.md,
          borderColor: checked ? colors.success : colors.borderStrong,
          backgroundColor: checked ? colors.success : colors.surface,
          margin: spacing.xs,
        },
      ]}>
      {checked ? (
        <Check size={22} color={colors.onPrimary} />
      ) : (
        // The number tells which set the empty box is; the label already says it to the screen reader.
        <Text style={[typography.body, { color: colors.textMuted }]}>{index + 1}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
});
