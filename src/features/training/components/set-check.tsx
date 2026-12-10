import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type SetCheckProps = {
  /** Zero-based position of the set; the label counts from 1. */
  index: number;
  checked: boolean;
  onToggle: () => void;
};

/** The tick at the end of a set row (TRAIN-09, SETROW-10). */
export function SetCheck({ index, checked, onToggle }: SetCheckProps) {
  const { colors, radius } = useTheme();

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
        },
      ]}>
      {/* The set number is the row's first column; an empty box is told from a ticked one by color and fill (HARD-08). */}
      <Check size={22} color={checked ? colors.onPrimary : colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
});
