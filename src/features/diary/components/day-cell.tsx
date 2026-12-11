import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ZoneChip } from '@/features/diary/components/zone-chip';
import { longDate } from '@/features/diary/domain/calendar';
import { zoneChip } from '@/features/diary/domain/zones';
import type { CalendarDay } from '@/services/endpoints/diary';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type DayCellProps = {
  /** `YYYY-MM-DD` of the cell. */
  date: string;
  /** The server's data for the day; absent renders no marks. */
  data?: CalendarDay;
  /** The training of the day was concluded (DIARY-06). */
  done?: boolean;
  today?: boolean;
  /** One line of a list, with the whole name written: the grid cannot hold a large font. */
  row?: boolean;
  onPress: (date: string) => void;
};

/** One day of the month: number, dot for a scheduled training, check when concluded and zone chip (DIARY-05..09, DIARY-11). */
export function DayCell({ date, data, done = false, today = false, row = false, onPress }: DayCellProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const training = data?.scheduled_training || null;
  const zone = zoneChip(data?.intensity_zone) ? data?.intensity_zone : null;
  // "hoje" is part of the name: as a state it was read as "selected".
  const label = [longDate(date), today ? 'hoje' : null, training, done ? 'Treino concluído' : null, zone]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => onPress(date)}
      style={[
        row ? styles.row : styles.cell,
        {
          backgroundColor: today ? colors.surfaceMuted : colors.surface,
          borderColor: today ? colors.primary : colors.border,
          borderRadius: radius.sm,
          padding: spacing.xs,
          gap: spacing.xs,
        },
      ]}>
      {row ? (
        <Text style={[typography.body, { color: colors.text, fontFamily: today ? fonts.textSemibold : fonts.text }]}>{label}</Text>
      ) : (
        <>
          <Text style={[typography.caption, { color: colors.text, fontFamily: today ? fonts.textSemibold : fonts.text }]}>{Number(date.slice(8, 10))}</Text>
          <View style={[styles.marks, { gap: spacing.xs }]}>
            {training ? <View testID="day-dot" style={[styles.dot, { backgroundColor: colors.primary }]} /> : null}
            {done ? <Check testID="day-check" size={14} color={colors.success} /> : null}
          </View>
          <ZoneChip zone={zone} />
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, minHeight: 64, borderWidth: 1, alignItems: 'center' },
  row: { minHeight: minTouch, borderWidth: 1, justifyContent: 'center' },
  marks: { flexDirection: 'row', alignItems: 'center', minHeight: 14 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
