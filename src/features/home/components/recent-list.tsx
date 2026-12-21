import { router } from 'expo-router';
import { ChevronRight, CircleCheck } from 'lucide-react-native';
import { Pressable, StyleSheet, Text } from 'react-native';

import type { RecentWorkout } from '@/features/home/domain/recent';
import { formatDate } from '@/features/evolution/domain/format';
import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type RecentListProps = {
  /** Newest first; `null` hides the line because the conclusion is unknown (HOME-13). */
  recent: RecentWorkout[] | null;
  /** Today's card already tells the last workout (UXS-29). */
  hidden?: boolean;
};

/** The last concluded workout in one line, which opens its day in the Diário (UXS-29). */
export function RecentList({ recent, hidden = false }: RecentListProps) {
  const { colors, spacing, typography } = useTheme();
  const last = recent?.[0];
  if (hidden || !last) return null;

  const text = `Último treino: ${last.name}, ${formatDate(last.date)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={() => router.push(`/diario/${last.date}`)}
      style={[styles.row, { borderColor: colors.border, paddingVertical: spacing.sm, gap: spacing.md }]}>
      <CircleCheck size={20} color={colors.success} />
      <Text style={[typography.body, styles.text, { color: colors.text }]}>{text}</Text>
      <ChevronRight size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch, borderBottomWidth: StyleSheet.hairlineWidth },
  text: { flex: 1 },
});
