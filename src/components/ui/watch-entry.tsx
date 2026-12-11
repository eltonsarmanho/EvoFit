import { ChevronRight, Watch } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** The entry to a watch screen: its name, one line about the connection and the arrow. */
export function WatchEntry({ title, line, onPress }: { title: string; line: string; onPress: () => void }) {
  const { colors, spacing, radius, typography } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${line}`}
      onPress={onPress}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
      ]}>
      <Watch size={24} color={colors.primary} />
      <View style={styles.text}>
        <Text style={[typography.body, styles.title, { color: colors.text }]}>{title}</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{line}</Text>
      </View>
      <ChevronRight size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  text: { flex: 1 },
  title: { fontFamily: fonts.textSemibold },
});
