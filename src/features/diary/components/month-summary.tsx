import { StyleSheet, Text, View } from 'react-native';

import type { CalendarMonth } from '@/services/endpoints/diary';
import { useTheme } from '@/theme/use-theme';

/** "Treinos agendados: N" and "Atividades: M"; nothing else of the summary is shown (DIARY-10). */
export function MonthSummary({ summary }: { summary: CalendarMonth['summary'] }) {
  const { colors, spacing, radius, typography } = useTheme();
  if (!summary) return null;

  return (
    <View
      style={[
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, gap: spacing.lg },
      ]}>
      <Text style={[typography.body, { color: colors.text }]}>{`Treinos agendados: ${summary.total_days_scheduled ?? 0}`}</Text>
      <Text style={[typography.body, { color: colors.text }]}>{`Atividades: ${summary.total_activities ?? 0}`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1 },
});
