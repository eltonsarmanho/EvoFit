import { StyleSheet, Text, View } from 'react-native';

import { ZoneChip } from '@/features/diary/components/zone-chip';
import { zoneChip } from '@/features/diary/domain/zones';
import { zoneName } from '@/features/evolution/domain/copy';
import type { CalendarDay, CalendarMonth } from '@/services/endpoints/diary';
import { useTheme } from '@/theme/use-theme';

type MonthSummaryProps = {
  summary: CalendarMonth['summary'];
  /** Concluded days of the month, or null when unknown. */
  done: number | null;
  days: CalendarDay[];
};

const count = (total: number, one: string, many: string) => `${total} ${total === 1 ? one : many}`;

/** The zones the month has, from the lightest to the strongest, with "no heart rate" last. */
function zonesOf(days: CalendarDay[]): string[] {
  const present = new Set(days.map((day) => day.intensity_zone).filter((zone): zone is string => zoneChip(zone) !== null));
  return [...present].sort((a, b) => Number(a === 'Sem FC') - Number(b === 'Sem FC') || a.localeCompare(b));
}

const nameOf = (zone: string) => (zone === 'Sem FC' ? 'sem frequência cardíaca' : zoneName(Number(zone.slice(-1))).toLowerCase());

/** What the month has: concluded, scheduled, activities and, in words, the zones shown on its days (DIARY-10, UXS-21). */
export function MonthSummary({ summary, done, days }: MonthSummaryProps) {
  const { colors, spacing, typography } = useTheme();
  const zones = zonesOf(days);
  const totals = [
    done === null ? null : count(done, 'concluído', 'concluídos'),
    summary ? count(summary.total_days_scheduled ?? 0, 'agendado', 'agendados') : null,
    summary ? count(summary.total_activities ?? 0, 'atividade', 'atividades') : null,
  ].filter(Boolean);

  return (
    <View style={{ gap: spacing.sm }}>
      {totals.length > 0 ? <Text style={[typography.body, { color: colors.text }]}>{totals.join(' · ')}</Text> : null}
      {zones.length > 0 ? (
        <View style={[styles.row, { gap: spacing.sm }]}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>Esforço:</Text>
          {zones.map((zone) => (
            <View key={zone} style={[styles.row, { gap: spacing.xs }]}>
              <ZoneChip zone={zone} />
              <Text style={[typography.caption, { color: colors.textMuted }]}>{nameOf(zone)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
});
