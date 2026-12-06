import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { longDate } from '@/features/diary/domain/calendar';
import type { ReadStatus, TodayState } from '@/features/home/domain/today';
import { useTheme } from '@/theme/use-theme';

type TodayCardProps = {
  /** Read state of the month of today: loading and error never say anything about the day (HOME-05). */
  status: ReadStatus;
  card: TodayState;
  /** `YYYY-MM-DD` of today. */
  today: string;
  next: { date: string; name: string } | null;
  onRetry: () => void;
};

/** "sexta-feira, 11 de dezembro": the long date without the year. */
const shortDate = (iso: string) => longDate(iso).replace(/ de \d{4}$/, '');

/** Card of the day: the workout of today to start or resume, the concluded one, or rest with the next workout (HOME-02..06). */
export function TodayCard({ status, card, today, next, onRetry }: TodayCardProps) {
  const { colors, spacing, radius, typography } = useTheme();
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
    body = (
      <>
        {title('Treino de hoje')}
        <Text style={[typography.body, { color: colors.text }]}>{card.name}</Text>
        <Button label={card.resume ? 'Continuar treino' : 'Começar treino'} onPress={() => router.push(`/training/${today}`)} />
      </>
    );
  } else if (card.kind === 'concluded') {
    body = (
      <>
        {title('Treino de hoje concluído')}
        <Text style={[typography.body, { color: colors.text }]}>{card.name}</Text>
        <Button label="Ver no Diário" onPress={() => router.push(`/diario/${today}`)} />
      </>
    );
  } else {
    body = (
      <>
        {title('Hoje é dia de descanso.')}
        {next ? (
          <Text style={[typography.body, { color: colors.textMuted }]}>{`Próximo treino: ${shortDate(next.date)} · ${next.name}`}</Text>
        ) : null}
        <Button label="Ver treinos" onPress={() => router.push('/treinos')} />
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
