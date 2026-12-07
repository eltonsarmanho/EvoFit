import { StyleSheet, Text, View } from 'react-native';

import { HowToRead } from '@/components/ui/how-to-read';
import type { CalendarDay } from '@/services/endpoints/diary';
import { useTheme } from '@/theme/use-theme';

const ZONE = /^Zona [0-5]$/;

function finite(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Heart rate, zone and calories of the day (DIARY-21, DIARY-22). An activity without heart rate is a workout
 * the student registered without wearing a watch (`trained`), or a watch activity that the server marks
 * "Sem FC" or that still carries calories. It is a normal day and never shows a zone.
 */
export function HeartRateBlock({ day, trained = false }: { day: CalendarDay | null; trained?: boolean }) {
  const { colors, spacing, radius, typography } = useTheme();
  if (!day) return null;

  const calories = finite(day.calories) ? `${Math.round(day.calories)} kcal` : null;
  const lines: string[] = [];
  if (day.has_heart_rate_data) {
    const avg = finite(day.avg_hr) ? `FC média ${Math.round(day.avg_hr)} bpm` : null;
    const max = finite(day.max_hr) ? `${avg ? 'máxima' : 'FC máxima'} ${Math.round(day.max_hr)} bpm` : null;
    const rate = [avg, max].filter(Boolean).join(' · ');
    if (rate) lines.push(rate);
    if (day.intensity_zone && ZONE.test(day.intensity_zone)) lines.push(day.intensity_zone);
  } else if (trained || day.intensity_zone === 'Sem FC' || calories) {
    lines.push('Atividade registrada sem frequência cardíaca');
  } else {
    return null;
  }
  if (calories) lines.push(calories);
  if (lines.length === 0) return null;

  return (
    <View
      style={[
        styles.block,
        { backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
      ]}>
      {lines.map((line) => (
        <Text key={line} style={[typography.body, { color: colors.text }]}>
          {line}
        </Text>
      ))}
      {day.has_heart_rate_data ? (
        <HowToRead subject="frequência cardíaca" text="FC é a frequência cardíaca, em batimentos por minuto (bpm)." />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignSelf: 'stretch' },
});
