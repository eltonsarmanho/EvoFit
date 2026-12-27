import { router, type Href } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { StatusMessage } from '@/components/ui/status-message';
import { TextAction } from '@/components/ui/text-action';
import { ScheduleDay } from '@/features/diary/components/schedule-day';
import { longDate } from '@/features/diary/domain/calendar';
import { useDayDetail } from '@/features/diary/use-day-detail';
import { useDayRemoval } from '@/features/diary/use-day-removal';
import { PAST_MESSAGE, useDayScheduling, type ScheduleChoice } from '@/features/diary/use-day-scheduling';
import { useDoneDates } from '@/features/diary/use-done-dates';
import { useToday } from '@/features/home/use-today';
import { isDayConcluded } from '@/features/share/domain/day-share';
import { useTheme } from '@/theme/use-theme';

type DaySheetProps = {
  date: string;
  onClose: () => void;
  /** A one-tap scheduling the server confirmed. */
  onScheduled: (date: string, name: string) => void;
};

/** A day of the calendar over the screen: schedule, start, open or remove (UXS-19). */
export function DaySheet({ date, onClose, onScheduled }: DaySheetProps) {
  const { colors, spacing, typography } = useTheme();
  const today = useToday();
  const detail = useDayDetail(date);
  const removal = useDayRemoval(date, detail);
  const scheduling = useDayScheduling(date, detail);
  const doneDates = useDoneDates();

  // The sheet leaves before the screen it opens.
  const go = (href: string) => {
    onClose();
    router.push(href as Href);
  };
  const details = (label: string) => <TextAction role="button" label={label} onPress={() => go(`/diario/${date}`)} />;
  const muted = [typography.body, { color: colors.textMuted }];

  const pick = scheduling
    ? {
        ...scheduling,
        onSchedule: async (choice: ScheduleChoice) => {
          const ok = await scheduling.onSchedule(choice);
          const name = scheduling.cycles
            .find((cycle) => cycle.cycle_id === choice.cycleId)
            ?.trainings.find((training) => training.template_id === choice.templateId)?.name;
          if (ok && name) onScheduled(date, name);
          return ok;
        },
      }
    : undefined;

  let body;
  if (detail.status === 'invalid' || detail.status === 'loading') {
    body = <ActivityIndicator accessibilityLabel="Carregando dia" color={colors.primary} size="large" />;
  } else if (detail.status === 'error') {
    body = (
      <>
        <Text accessibilityRole="alert" style={[typography.body, { color: colors.text }]}>
          Não foi possível carregar o dia. Tente de novo.
        </Text>
        <Button label="Tentar de novo" onPress={detail.refetch} />
      </>
    );
  } else if (detail.status === 'none') {
    body = (
      <>
        {!pick || (pick.state === 'closed' && pick.closedText === PAST_MESSAGE) ? (
          <Text style={muted}>Nenhum treino neste dia.</Text>
        ) : (
          <ScheduleDay scheduling={pick} />
        )}
        {detail.heartRate?.has_heart_rate_data ? details('Ver detalhes do dia') : null}
      </>
    );
  } else {
    const concluded =
      isDayConcluded({ date, rows: detail.rows, free: detail.free, completed: detail.heartRate?.completed === true, doneDates }) ||
      removal?.state === 'concluded';
    body = (
      <>
        <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
          {detail.trainingType}
        </Text>
        {concluded ? (
          <Button label="Ver cargas e detalhes" onPress={() => go(`/diario/${date}`)} />
        ) : (
          <>
            <Button label={date === today ? 'Começar treino' : 'Abrir treino'} onPress={() => go(`/training/${date}`)} />
            {details('Ver exercícios do dia')}
          </>
        )}
        {removal?.state === 'removable' ? (
          <View style={{ gap: spacing.sm }}>
            <Button
              label="Remover agendamento"
              variant="destructive"
              onPress={removal.onRemove}
              loading={removal.busy}
              disabled={!removal.online}
            />
            {removal.online ? null : <Text style={muted}>Remover precisa de internet.</Text>}
          </View>
        ) : null}
      </>
    );
  }

  return (
    <Sheet title={longDate(date)} onClose={onClose} busy={Boolean(scheduling?.busy || removal?.busy)}>
      {body}
      <StatusMessage message={removal?.message?.text} tone={removal?.message?.ok ? 'success' : 'danger'} />
    </Sheet>
  );
}
