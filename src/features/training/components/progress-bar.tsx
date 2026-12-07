import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

/** Exercises confirmed by the server over the total (TRAIN-10). */
export function ProgressBar({ done, total }: { done: number; total: number }) {
  const { colors, spacing, radius, typography } = useTheme();
  const text = `${done} de ${total} exercícios`;
  const ratio = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;

  return (
    // One element for the screen reader: the text and the bar say the same thing.
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={text}
      accessibilityValue={{ min: 0, max: total, now: done }}
      style={{ gap: spacing.xs }}>
      <Text style={[typography.caption, { color: colors.textMuted }]}>{text}</Text>
      <View style={[styles.track, { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill }]}>
        <View
          testID="progress-fill"
          style={{ width: `${ratio * 100}%`, height: '100%', backgroundColor: colors.success, borderRadius: radius.pill }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, overflow: 'hidden' },
});
