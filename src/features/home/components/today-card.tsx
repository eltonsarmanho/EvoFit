import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { FREE_HINT } from '@/features/free-training/domain';
import { TrainTodaySheet } from '@/features/home/components/train-today-sheet';
import type { ReadStatus, TodayState } from '@/features/home/domain/today';
import { shortDate } from '@/features/home/domain/week';
import type { CycleTraining } from '@/services/endpoints/diary';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** "3 exercícios: Supino, Remada, Prancha", or only the count while the server does not send the names. */
function whatItHas(training: CycleTraining): string {
  if (training.free) return FREE_HINT;
  const count = `${training.exercise_count} ${training.exercise_count === 1 ? 'exercício' : 'exercícios'}`;
  const names = training.exercises?.map((exercise) => exercise.exercise_name).join(', ');
  return names ? `${count}: ${names}` : count;
}

type TodayCardProps = {
  /** Read state of the month of today: loading and error never say anything about the day (HOME-05). */
  status: ReadStatus;
  card: TodayState;
  /** The training scheduled for today, when the cycles tell which one it is. */
  training?: CycleTraining;
  /** `YYYY-MM-DD` of today. */
  today: string;
  next: { date: string; name: string } | null;
  onRetry: () => void;
};

/** Card of the day: the workout of today to start or resume, the concluded one, or none with the way to train today (UXS-14, UXS-31). */
export function TodayCard({ status, card, training, today, next, onRetry }: TodayCardProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const [choosing, setChoosing] = useState(false);
  const title = (text: string) => (
    <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
      {text}
    </Text>
  );

  let body;
  if (status === 'error') {
    body = (
      <>
        {title('Treino de hoje')}
        <Text accessibilityRole="alert" style={[typography.body, { color: colors.text }]}>
          Não foi possível carregar o treino de hoje.
        </Text>
        <Button label="Tentar de novo" onPress={onRetry} />
      </>
    );
  } else if (status === 'loading' || card.kind === 'unknown') {
    body = (
      <>
        {title('Treino de hoje')}
        <ActivityIndicator accessibilityLabel="Carregando treino de hoje" color={colors.primary} />
      </>
    );
  } else if (card.kind === 'scheduled') {
    const detail = training ? whatItHas(training) : null;
    body = (
      <>
        {title('Treino de hoje')}
        <Text style={[typography.body, { color: colors.text, fontFamily: fonts.textSemibold }]}>{card.name}</Text>
        {detail ? <Text style={[typography.body, { color: colors.textMuted }]}>{detail}</Text> : null}
        <Button label={card.resume ? 'Continuar treino' : 'Começar treino'} onPress={() => router.push(`/training/${today}`)} />
      </>
    );
  } else if (card.kind === 'concluded') {
    body = (
      <>
        {title('Concluído hoje')}
        <Text style={[typography.body, { color: colors.text }]}>{card.name}</Text>
        <Button label="Compartilhar treino" onPress={() => router.push(`/compartilhar/${today}`)} />
        <Button label="Ver cargas e detalhes" variant="secondary" onPress={() => router.push(`/diario/${today}`)} />
      </>
    );
  } else {
    body = (
      <>
        {title('Nenhum treino marcado para hoje')}
        {next ? <Text style={[typography.body, { color: colors.textMuted }]}>{`Próximo: ${shortDate(next.date)} · ${next.name}`}</Text> : null}
        <Button label="Treinar hoje" onPress={() => setChoosing(true)} />
        {choosing ? <TrainTodaySheet today={today} onClose={() => setChoosing(false)} /> : null}
      </>
    );
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
      ]}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
});
