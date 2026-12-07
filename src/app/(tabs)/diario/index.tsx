import { HowToRead } from '@/components/ui/how-to-read';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { withCalendar } from '@/features/diary/domain/done-dates';
import { MonthGrid } from '@/features/diary/components/month-grid';
import { MonthHeader } from '@/features/diary/components/month-header';
import { MonthSummary } from '@/features/diary/components/month-summary';
import { ProgressionList } from '@/features/diary/components/progression-list';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { shiftMonth, type MonthRef } from '@/features/diary/domain/calendar';
import { CALENDAR_HELP } from '@/features/diary/domain/zones';
import { useCalendarMonth } from '@/features/diary/queries';
import { useDoneDates } from '@/features/diary/use-done-dates';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { localIsoDate } from '@/features/training/domain/dates';
import { trainingKeys, useCycleTrainings } from '@/features/training/queries';
import { useTheme } from '@/theme/use-theme';

const MODES = [
  { id: 'calendar', label: 'Calendário' },
  { id: 'progression', label: 'Progressão' },
] as const;

export default function DiaryRoute() {
  const { colors, spacing, typography } = useTheme();
  const [mode, setMode] = useState<(typeof MODES)[number]['id']>('calendar');
  const queryClient = useQueryClient();
  const today = localIsoDate(new Date());
  const [current] = useState<MonthRef>(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }));
  const [view, setView] = useState<MonthRef>(current);
  const month = useCalendarMonth(view.year, view.month);
  const done = useDoneDates();
  const cycles = useCycleTrainings();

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
  let body;
  if (month.data) {
    const { data, source, fetchedAt } = month.data;
    body = (
      <>
        {source === 'cache' ? <StaleLabel fetchedAt={fetchedAt} onRetry={retry} /> : null}
        <MonthGrid
          year={view.year}
          month={view.month}
          days={data.days}
          done={withCalendar(done, data.days)}
          today={today}
          onPressDay={(date) => router.push(`/diario/${date}` as Href)}
        />
        <MonthSummary summary={data.summary} />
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

  let progression;
  if (cycles.data) {
    const { data, source, fetchedAt } = cycles.data;
    progression = (
      <>
        {source === 'cache' ? <StaleLabel fetchedAt={fetchedAt} onRetry={() => void cycles.refetch()} /> : null}
        <ProgressionList cycles={data} />
      </>
    );
  } else if (cycles.isError) {
    progression = (
      <View style={{ gap: spacing.lg }}>
        <Text accessibilityRole="alert" style={[typography.body, styles.centered, { color: colors.text }]}>
          Não foi possível carregar a progressão. Tente de novo.
        </Text>
        <Button label="Tentar de novo" onPress={() => void cycles.refetch()} />
      </View>
    );
  } else {
    progression = <ActivityIndicator accessibilityLabel="Carregando progressão" color={colors.primary} size="large" />;
  }

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <Text accessibilityRole="header" style={[typography.title, { color: colors.text }]}>
          Diário
        </Text>
        <OfflineBanner />
        <SegmentedControl options={MODES} value={mode} onChange={setMode} />
        {mode === 'calendar' ? (
          <>
            <MonthHeader view={view} today={current} onShift={(delta) => setView((previous) => shiftMonth(previous, delta))} />
            {body}
            <HowToRead subject="calendário" text={CALENDAR_HELP} />
          </>
        ) : (
          progression
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { textAlign: 'center' },
});
