import { Pressable, StyleSheet, Text, View } from 'react-native';

import { addDaysIso, localIsoDate } from '@/features/training/domain/dates';
import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const MAX_DAYS = 14;
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

type DayPickerProps = {
  /** First and last day of the cycle, `YYYY-MM-DD`. */
  cycleStart: string;
  cycleEnd: string;
  selected: string | null;
  /** The training name of each date already scheduled (ONE-02). */
  occupied?: ReadonlyMap<string, { name: string }>;
  /** Receives the chosen day as `YYYY-MM-DD`. */
  onSelect: (date: string) => void;
};

/** The days that can be chosen: from today to the cycle end, never before its start, at most 14 (TRAIN-58). */
function listDays(today: string, cycleStart: string, cycleEnd: string): string[] {
  const days: string[] = [];
  let day = today < cycleStart ? cycleStart : today;
  while (day <= cycleEnd && days.length < MAX_DAYS) {
    days.push(day);
    day = addDaysIso(day, 1);
  }
  return days;
}

function dayLabel(iso: string, today: string): string {
  if (iso === today) return 'Hoje';
  const [year, month, day] = iso.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(year, month - 1, day).getDay()];
  return `${weekday} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

/** Row of selectable days of the cycle; no calendar library. */
export function DayPicker({ cycleStart, cycleEnd, selected, occupied, onSelect }: DayPickerProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const today = localIsoDate(new Date());
  const days = listDays(today, cycleStart, cycleEnd);

  if (days.length === 0) {
    return <Text style={[typography.body, { color: colors.textMuted }]}>Não há dias disponíveis neste ciclo.</Text>;
  }

  return (
    <View accessibilityRole="radiogroup" style={[styles.wrap, { gap: spacing.sm }]}>
      {days.map((day) => {
        const isSelected = day === selected;
        const holder = occupied?.get(day)?.name;
        const color = isSelected ? colors.onPrimary : colors.text;
        return (
          <Pressable
            key={day}
            accessibilityRole="radio"
            accessibilityLabel={holder ? `${dayLabel(day, today)}, ocupado: ${holder}` : dayLabel(day, today)}
            accessibilityState={{ checked: isSelected }}
            onPress={() => onSelect(day)}
            style={{
              backgroundColor: isSelected ? colors.primary : holder ? colors.surfaceMuted : colors.surface,
              borderColor: isSelected ? colors.primary : holder ? colors.borderStrong : colors.border,
              borderRadius: radius.md,
              borderWidth: 1,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.md,
              minHeight: minTouch,
              justifyContent: 'center',
            }}>
            <Text style={[typography.body, { color }]}>{dayLabel(day, today)}</Text>
            {occupied ? (
              <Text style={[typography.caption, holder ? styles.holder : null, { color: isSelected || holder ? color : colors.textMuted }]}>
                {holder ? `● ${holder}` : 'livre'}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  holder: { fontWeight: '600' },
});
