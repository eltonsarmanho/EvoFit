import { ChevronRight, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { WATCH_COPY } from '@/features/watches/copy';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** "Conecte seu relógio": the dashed card of a student with no watch, which opens the choice (WATCH-02). */
export function WatchInvite({ onPress }: { onPress: () => void }) {
  const { colors, spacing, radius, typography } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${WATCH_COPY.ctaTitle}. ${WATCH_COPY.ctaLine}`}
      onPress={onPress}
      style={[
        styles.card,
        { borderColor: colors.borderStrong, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md, backgroundColor: colors.surface },
      ]}>
      <View style={[styles.mark, { backgroundColor: colors.surfaceMuted }]}>
        <Plus size={20} color={colors.link} />
      </View>
      <View style={styles.text}>
        <Text style={[typography.body, styles.title, { color: colors.text }]}>{WATCH_COPY.ctaTitle}</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{WATCH_COPY.ctaLine}</Text>
      </View>
      <ChevronRight size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderStyle: 'dashed', flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  mark: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  title: { fontFamily: fonts.textSemibold },
});
