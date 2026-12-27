import { Check, Minus, X } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import type { ReadStatus } from '@/features/home/domain/today';
import { shortDate, type WeekDayState, type WeekSummary } from '@/features/home/domain/week';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';
import { fonts, minTouch } from '@/theme/tokens';

type WeekCardProps = {
  status: ReadStatus;
  week: WeekSummary | null;
  onRetry: () => void;
  /** Opens the day over the screen (UXS-28). */
  onPressDay: (date: string) => void;
};

const INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;

const STATE_LABEL: Record<WeekDayState, string> = {
  done: 'treino concluído',
  scheduled: 'treino agendado',
  incomplete: 'treino incompleto',
  missed: 'treino perdido',
  today: 'hoje, sem treino',
  free: 'sem treino',
};

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/** "1 de 2 treinos", "3 treinos agendados" when the conclusion is unknown, or none scheduled (HOME-08, HOME-09, HOME-11). */
function summaryText({ scheduledCount, doneCount }: WeekSummary): string {
  if (scheduledCount === 0) return 'Nenhum treino agendado esta semana.';
  if (doneCount === null) return `${scheduledCount} ${plural(scheduledCount, 'treino agendado', 'treinos agendados')}`;
  return `${doneCount} de ${scheduledCount} ${plural(scheduledCount, 'treino', 'treinos')}`;
}

/** The week, Sunday to Saturday: how many workouts are concluded and a marker per day (HOME-08..11). */
export function WeekCard({ status, week, onRetry, onPressDay }: WeekCardProps) {
  const { colors, spacing, radius, typography } = useTheme();
  // The circle grows with the font and never beyond its column, so seven always fit.
  const circle = Math.min(40, 32 * Math.max(1, useFontScale()));

  let body;
  if (status === 'error') {
    body = (
      <>
        <Text accessibilityRole="alert" style={[typography.body, { color: colors.text }]}>
          Não foi possível carregar a semana.
        </Text>
        <Button label="Tentar de novo" onPress={onRetry} />
      </>
    );
  } else if (status === 'loading' || week === null) {
    body = <ActivityIndicator accessibilityLabel="Carregando semana" color={colors.primary} />;
  } else {
    body = (
      <>
        <Text style={[typography.body, { color: colors.text }]}>{summaryText(week)}</Text>
        <View style={[styles.markers, { gap: spacing.xs }]}>
          {week.days.map(({ date, state, planned, current }, index) => {
            // Today is told only by bold text. The blue circle means a scheduled training.
            const isToday = state === 'today' || current === true;
            const bare = state === 'free' || (state === 'today' && !planned);
            const tone = state === 'done' ? colors.success : state === 'missed' ? colors.danger : colors.link;
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                onPress={() => onPressDay(date)}
                accessibilityLabel={`${shortDate(date)}: ${planned ? 'hoje, treino agendado' : `${current ? 'hoje, ' : ''}${STATE_LABEL[state]}`}`}
                style={[styles.marker, { gap: spacing.xs }]}>
                <Text style={[typography.caption, { color: isToday ? colors.text : colors.textMuted, fontFamily: isToday ? fonts.textSemibold : fonts.text }]}>
                  {INITIALS[index]}
                </Text>
                <View
                  style={[
                    styles.circle,
                    {
                      width: '100%',
                      maxWidth: circle,
                      aspectRatio: 1,
                      backgroundColor: state === 'done' ? tone : 'transparent',
                      borderColor: bare ? 'transparent' : tone,
                      borderRadius: radius.pill,
                    },
                  ]}>
                  {state === 'done' ? (
                    <Check testID="week-check" size={16} color={colors.onSuccess} />
                  ) : state === 'incomplete' ? (
                    <Minus testID="week-partial" size={16} color={tone} />
                  ) : state === 'missed' ? (
                    <X testID="week-cross" size={16} color={tone} />
                  ) : (
                    <Text
                      style={[
                        typography.caption,
                        { color: state === 'free' ? colors.textMuted : colors.text, fontFamily: isToday ? fonts.textSemibold : fonts.text },
                      ]}>
                      {Number(date.slice(8, 10))}
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text style={[typography.caption, { color: colors.textMuted }]}>Toque num dia para ver ou agendar.</Text>
      </>
    );
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
      ]}>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        Semana
      </Text>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  markers: { flexDirection: 'row' },
  marker: { flex: 1, alignItems: 'center', minHeight: minTouch },
  circle: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
