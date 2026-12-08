import { Pressable, Text } from 'react-native';

import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** One option of a set: a check box when several may be marked, a radio when only one. */
export function Choice({
  label,
  accessibilityLabel,
  role,
  checked,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  role: 'checkbox' | 'radio';
  checked: boolean;
  onPress: () => void;
}) {
  const { colors, spacing, radius, typography } = useTheme();

  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={{
        minHeight: minTouch,
        minWidth: minTouch,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderWidth: 1,
        borderRadius: radius.pill,
        borderColor: checked ? colors.primary : colors.borderStrong,
        backgroundColor: checked ? colors.primary : colors.surface,
      }}>
      {/* The mark keeps the choice visible without colour. */}
      <Text style={[typography.body, { color: checked ? colors.onPrimary : colors.text }]}>{checked ? `✓ ${label}` : label}</Text>
    </Pressable>
  );
}
