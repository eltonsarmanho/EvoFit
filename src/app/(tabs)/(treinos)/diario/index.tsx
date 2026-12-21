import { HowToRead } from '@/components/ui/how-to-read';
import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { UndoToast } from '@/components/ui/undo-toast';
import { DaySheet } from '@/features/diary/components/day-sheet';
import { useScheduleUndo } from '@/features/diary/use-schedule-undo';
import { withCalendar } from '@/features/diary/domain/done-dates';
import { MonthGrid } from '@/features/diary/components/month-grid';
import { MonthHeader } from '@/features/diary/components/month-header';
import { MonthSummary } from '@/features/diary/components/month-summary';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { TrainingsHeader } from '@/features/diary/components/trainings-header';
import { shiftMonth, type MonthRef } from '@/features/diary/domain/calendar';
import { CALENDAR_HELP } from '@/features/diary/domain/zones';
import { useCalendarMonth } from '@/features/diary/queries';
import { useDoneDates } from '@/features/diary/use-done-dates';
import { localIsoDate } from '@/features/training/domain/dates';
import { trainingKeys } from '@/features/training/queries';
import { useTheme } from '@/theme/use-theme';

export default function DiaryRoute() {
  const { colors, spacing, typography } = useTheme();
  const queryClient = useQueryClient();
  const today = localIsoDate(new Date());
  const [current] = useState<MonthRef>(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }));
  const [view, setView] = useState<MonthRef>(current);
  const month = useCalendarMonth(view.year, view.month);
  const done = useDoneDates();

  // Coming back from a day reloads the concluded dates; the first focus is the mount, which already loads them.
  const mounted = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!mounted.current) {
        mounted.current = true;
        return;
      }
      void queryClient.invalidateQueries({ queryKey: trainingKeys.cycleTrainings });
    }, [queryClient]),
  );

  const retry = () => void month.refetch();
  const [sheet, setSheet] = useState<string | null>(null);
  const undo = useScheduleUndo();
  let body;
  if (month.data) {
    const { data, source, fetchedAt } = month.data;
    const concluded = withCalendar(done, data.days);
    const prefix = `${view.year}-${String(view.month).padStart(2, '0')}-`;
    body = (
      <>
        {source === 'cache' ? <StaleLabel fetchedAt={fetchedAt} onRetry={retry} /> : null}
        <MonthGrid
          year={view.year}
          month={view.month}
          days={data.days}
          done={concluded}
          today={today}
          onPressDay={(date) => {
            undo.dismiss();
            setSheet(date);
          }}
        />
        <Text style={[typography.caption, { color: colors.textMuted }]}>Toque num dia livre para agendar.</Text>
        <MonthSummary
          summary={data.summary}
          done={concluded === null ? null : [...concluded].filter((date) => date.startsWith(prefix)).length}
          days={data.days}
        />
      </>
    );
  } else if (month.isError) {
    body = (
      <View style={{ gap: spacing.lg }}>
        <Text accessibilityRole="alert" style={[typography.body, styles.centered, { color: colors.text }]}>
          Não foi possível carregar o mês. Tente de novo.
        </Text>
        <Button label="Tentar de novo" onPress={retry} />
      </View>
    );
  } else {
    body = <ActivityIndicator accessibilityLabel="Carregando mês" color={colors.primary} size="large" />;
  }

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <TrainingsHeader view="calendar" />
        <MonthHeader
          view={view}
          today={current}
          onShift={(delta) => {
            undo.dismiss();
            setView((previous) => shiftMonth(previous, delta));
          }}
        />
        {body}
        <HowToRead subject="calendário" text={CALENDAR_HELP} />
      </ScrollView>
      <View style={{ paddingHorizontal: spacing.lg }}>
        <UndoToast message={undo.notice?.message ?? null} onUndo={undo.notice?.onUndo} />
      </View>
      {sheet ? (
        <DaySheet
          date={sheet}
          onClose={() => setSheet(null)}
          onScheduled={(date, name) => {
            setSheet(null);
            undo.scheduled(date, name);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { textAlign: 'center' },
});
