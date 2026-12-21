import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type SetNumberProps = {
  /** Zero-based position of the set; the button shows it counting from 1. */
  index: number;
  checked: boolean;
  onToggle: () => void;
  disabled?: boolean;
};

/** The numbered button that concludes one set of a pyramid (SETLAY-11 to SETLAY-13, SETLAY-16). */
export function SetNumber({ index, checked, onToggle, disabled = false }: SetNumberProps) {
  const { colors, radius, typography } = useTheme();

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={`Série ${index + 1}`}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onToggle}
      style={[
        styles.box,
        {
          borderRadius: radius.md,
          borderColor: checked ? colors.success : colors.borderStrong,
          backgroundColor: checked ? colors.success : colors.surface,
          opacity: disabled ? 0.4 : 1,
        },
      ]}>
      <Text style={[typography.body, { color: checked ? colors.onSuccess : colors.text, fontFamily: fonts.textSemibold }]}>{index + 1}</Text>
      {/* The color is not the only sign: a done button also carries a tick on its corner (HARD-08). */}
      {checked ? (
        <View style={[styles.badge, { backgroundColor: colors.surface, borderColor: colors.success }]}>
          <Check size={12} color={colors.success} strokeWidth={3} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  badge: { position: 'absolute', top: -7, right: -7, width: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
