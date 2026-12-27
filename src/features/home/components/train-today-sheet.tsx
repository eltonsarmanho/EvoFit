import { router } from 'expo-router';
import { ActivityIndicator, Text } from 'react-native';

import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { StatusMessage } from '@/components/ui/status-message';
import { TextAction } from '@/components/ui/text-action';
import { TrainingChoices } from '@/features/diary/components/training-choices';
import { useScheduleChoice } from '@/features/diary/use-schedule-choice';
import { NO_CYCLE_MESSAGE, type ScheduleChoice } from '@/features/diary/use-day-scheduling';
import { useCycleTrainings } from '@/features/training/queries';
import { useTheme } from '@/theme/use-theme';

/** "Qual treino você vai fazer?": one tap marks today and starts, only after the server confirms (UXS-15, UXS-16). */
export function TrainTodaySheet({ today, onClose }: { today: string; onClose: () => void }) {
  const { colors, typography } = useTheme();
  const cycles = useCycleTrainings();
  const scheduling = useScheduleChoice();
  const muted = [typography.body, { color: colors.textMuted }];
  const covering = cycles.data?.data.filter((cycle) => cycle.start_date <= today && today <= cycle.end_date);

  const start = async (choice: ScheduleChoice) => {
    if (!(await scheduling.pick(today, choice))) return;
    onClose();
    router.push(`/training/${today}`);
  };

  let body;
  if (!covering) {
    body = cycles.isError ? (
      <>
        <Text accessibilityRole="alert" style={[typography.body, { color: colors.text }]}>
          Não foi possível carregar os treinos para agendar.
        </Text>
        <Button label="Tentar de novo" onPress={scheduling.retry} />
      </>
    ) : (
      <ActivityIndicator accessibilityLabel="Carregando treinos" color={colors.primary} />
    );
  } else if (covering.length === 0) {
    body = <Text style={muted}>{NO_CYCLE_MESSAGE}</Text>;
  } else {
    body = (
      <>
        <Text style={muted}>{scheduling.blocked ?? 'Toque para marcar hoje e começar.'}</Text>
        {scheduling.stale ? <TextAction role="button" label="Tentar de novo" onPress={scheduling.retry} /> : null}
        <TrainingChoices
          cycles={covering}
          selected={scheduling.selected}
          busy={scheduling.busy}
          disabled={scheduling.blocked !== null}
          hint="Marca hoje e começa."
          onPick={(choice) => void start(choice)}
        />
        <StatusMessage message={scheduling.error} tone="danger" />
      </>
    );
  }

  return (
    <Sheet title="Qual treino você vai fazer?" onClose={onClose} busy={scheduling.busy}>
      {body}
    </Sheet>
  );
}
