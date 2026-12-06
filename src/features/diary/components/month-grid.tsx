import { StyleSheet, Text, View } from 'react-native';

import { DayCell } from '@/features/diary/components/day-cell';
import { buildMonthGrid } from '@/features/diary/domain/calendar';
import type { CalendarDay } from '@/services/endpoints/diary';
import { useTheme } from '@/theme/use-theme';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

type MonthGridProps = {
  year: number;
  month: number;
  /** The server's days of the month; a missing day renders without marks. */
  days: CalendarDay[];
  /** Concluded dates, or `null` when unknown (no check anywhere, DIARY-13). */
  done: ReadonlySet<string> | null;
  /** `YYYY-MM-DD` of today in local time. */
  today: string;
  onPressDay: (date: string) => void;
};

/** The month in Sunday-to-Saturday weeks, with the weekday header (DIARY-01, DIARY-09). */
export function MonthGrid({ year, month, days, done, today, onPressDay }: MonthGridProps) {
  const { colors, spacing, typography } = useTheme();
  const byDate = new Map(days.map((day) => [day.date, day]));
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;

  return (
    <View style={{ gap: spacing.xs }}>
      <View style={[styles.row, { gap: spacing.xs }]}>
        {WEEKDAYS.map((weekday) => (
          <Text key={weekday} style={[typography.caption, styles.weekday, { color: colors.textMuted }]}>
            {weekday}
          </Text>
        ))}
      </View>
      {buildMonthGrid(year, month).map((week, index) => (
        <View key={index} style={[styles.row, { gap: spacing.xs }]}>
          {week.map((day, column) => {
            if (day === null) return <View key={column} style={styles.fill} />;
            const date = `${prefix}${String(day).padStart(2, '0')}`;
            return (
              <DayCell key={column} date={date} data={byDate.get(date)} done={done?.has(date) ?? false} today={date === today} onPress={onPressDay} />
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  fill: { flex: 1 },
  weekday: { flex: 1, textAlign: 'center' },
});
