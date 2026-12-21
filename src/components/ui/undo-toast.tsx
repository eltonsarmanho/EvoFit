import { Check } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { useAnnounce } from '@/components/ui/status-message';
import { TextAction } from '@/components/ui/text-action';
import { useTheme } from '@/theme/use-theme';

/**
 * What just happened, with "Desfazer". It has no time limit (WCAG 2.2.1): whoever shows it takes it away on the
 * student's next action. It sits in the layout, so it never covers the main button.
 */
export function UndoToast({ message, onUndo }: { message: string | null; onUndo?: () => void }) {
  const { colors, spacing, radius, typography } = useTheme();
  useAnnounce(message);
  if (!message) return null;

  return (
    <View
      testID="undo-toast"
      accessibilityLiveRegion="polite"
      style={[
        styles.box,
        { backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, gap: spacing.sm },
      ]}>
      <Check size={20} color={colors.success} />
      <Text style={[typography.body, styles.text, { color: colors.text, paddingVertical: spacing.sm }]}>{message}</Text>
      {onUndo ? <TextAction role="button" label="Desfazer" onPress={onUndo} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  text: { flex: 1 },
});
