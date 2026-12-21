import { ChevronRight, Watch } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** The entry to a watch screen, in one line: its name, how the connection is and the arrow (UXS-30). */
export function WatchEntry({ title, line, onPress }: { title: string; line: string; onPress: () => void }) {
  const { colors, spacing, typography } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${line}`}
      onPress={onPress}
      style={[styles.row, { borderColor: colors.border, paddingVertical: spacing.sm, gap: spacing.md }]}>
      <Watch size={20} color={colors.link} />
      {/* Wraps instead of being cut, also with large fonts. */}
      <View style={[styles.text, { columnGap: spacing.sm }]}>
        <Text style={[typography.body, styles.title, { color: colors.text }]}>{title}</Text>
        <Text style={[typography.body, { color: colors.textMuted }]}>{line}</Text>
      </View>
      <ChevronRight size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch, borderBottomWidth: StyleSheet.hairlineWidth },
  text: { flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
  title: { fontFamily: fonts.textSemibold },
});
