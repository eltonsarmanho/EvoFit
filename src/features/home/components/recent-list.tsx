import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { RecentWorkout } from '@/features/home/domain/recent';
import { shortDate } from '@/features/home/domain/week';
import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type RecentListProps = {
  /** Newest first; `null` hides the block because the conclusion is unknown (HOME-13). */
  recent: RecentWorkout[] | null;
};

/** The latest concluded workouts, each opening its day in the Diário (HOME-12, HOME-13). */
export function RecentList({ recent }: RecentListProps) {
  const { colors, spacing, radius, typography } = useTheme();
  if (recent === null) return null;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
      ]}>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        Últimos treinos
      </Text>
      {recent.length === 0 ? (
        <Text style={[typography.body, { color: colors.textMuted }]}>Nenhum treino concluído ainda.</Text>
      ) : (
        recent.map(({ date, name }) => (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityLabel={`${shortDate(date)}, ${name}`}
            onPress={() => router.push(`/diario/${date}`)}
            style={[styles.item, { borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }]}>
            <Text style={[typography.body, { color: colors.text }]}>{name}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{shortDate(date)}</Text>
          </Pressable>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  item: { minHeight: minTouch, justifyContent: 'center', borderWidth: 1 },
});
