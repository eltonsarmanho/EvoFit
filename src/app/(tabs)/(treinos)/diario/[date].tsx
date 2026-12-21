import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StackHeader } from '@/components/navigation/stack-header';
import { UndoToast } from '@/components/ui/undo-toast';
import { DayDetail } from '@/features/diary/components/day-detail';
import { useDayRemoval } from '@/features/diary/use-day-removal';
import { useDayScheduling } from '@/features/diary/use-day-scheduling';
import { useDayDetail } from '@/features/diary/use-day-detail';
import { useScheduleUndo } from '@/features/diary/use-schedule-undo';
import { useDoneDates } from '@/features/diary/use-done-dates';
import { dayConclusion, isDayConcluded } from '@/features/share/domain/day-share';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { useTheme } from '@/theme/use-theme';

export default function DayRoute() {
  const params = useLocalSearchParams<{ date?: string | string[] }>();
  const date = (Array.isArray(params.date) ? params.date[0] : params.date) ?? '';
  const detail = useDayDetail(date);
  const removal = useDayRemoval(date, detail);
  const scheduling = useDayScheduling(date, detail);
  const undo = useScheduleUndo();
  const doneDates = useDoneDates();
  const { colors, spacing, typography } = useTheme();

  const day =
    detail.status === 'ready'
      ? { date, rows: detail.rows, free: detail.free, completed: detail.heartRate?.completed === true, doneDates }
      : null;
  const conclusion = day ? dayConclusion(day) : null;
  // Without the loads the app cannot say that an exercise is missing, nor which ones were skipped.
  const share =
    conclusion !== null && detail.status === 'ready' && !detail.loadsFailed
      ? { state: conclusion, onShare: () => router.push(`/compartilhar/${date}`) }
      : undefined;

  // Coming back from `training/<date>` reloads the day; the first focus is the mount, which already loads it.
  const latest = useRef(detail);
  useEffect(() => {
    latest.current = detail;
  });
  const mounted = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!mounted.current) {
        mounted.current = true;
        return;
      }
      const current = latest.current;
      if (current.status === 'ready' || current.status === 'none' || current.status === 'error') current.refetch();
    }, []),
  );

  let body: ReactNode;
  if (detail.status === 'invalid') {
    body = (
      <Text accessibilityRole="alert" style={[typography.body, styles.centered, { color: colors.text }]}>
        Data inválida.
      </Text>
    );
  } else if (detail.status === 'loading') {
    body = <ActivityIndicator accessibilityLabel="Carregando dia" color={colors.primary} size="large" />;
  } else {
    body = (
      <DayDetail
        date={date}
        detail={detail}
        removal={
          removal && {
            ...removal,
            // The notice goes with the next action.
            onRemove: () => {
              undo.dismiss();
              removal.onRemove();
            },
          }
        }
        scheduling={
          scheduling && {
            ...scheduling,
            onSchedule: async (choice) => {
              const ok = await scheduling.onSchedule(choice);
              const name = scheduling.cycles
                .find((cycle) => cycle.cycle_id === choice.cycleId)
                ?.trainings.find((training) => training.template_id === choice.templateId)?.name;
              if (ok && name) undo.scheduled(date, name);
              return ok;
            },
          }
        }
        share={share}
        concluded={day !== null && isDayConcluded(day)}
        onOpenTraining={(value) => router.push(`/training/${value}`)}
      />
    );
  }

  return (
    // "Dia": the body already opens with the full date as its heading (NAV-13); the bar covers the top inset (NAV-23).
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <StackHeader title="Dia" parent="/diario" />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <OfflineBanner />
        {body}
      </ScrollView>
      <View style={{ paddingHorizontal: spacing.lg }}>
        <UndoToast message={undo.notice?.message ?? null} onUndo={undo.notice?.onUndo} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { textAlign: 'center' },
});
