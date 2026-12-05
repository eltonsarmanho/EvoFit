import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/theme/use-theme';

const MIN_TOUCH = 44;

type SetCheckProps = {
  /** Zero-based position of the set; the label counts from 1. */
  index: number;
  checked: boolean;
  onToggle: () => void;
};

/** The tick of one set (TRAIN-09). */
export function SetCheck({ index, checked, onToggle }: SetCheckProps) {
  const { colors, radius, spacing } = useTheme();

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
          borderColor: checked ? colors.success : colors.border,
          backgroundColor: checked ? colors.success : colors.surface,
          margin: spacing.xs,
        },
      ]}>
      {checked ? <Check size={22} color={colors.onPrimary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
});
