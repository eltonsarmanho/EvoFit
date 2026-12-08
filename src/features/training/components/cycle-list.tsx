import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FREE_HINT } from '@/features/free-training/domain';
import { Button } from '@/components/ui/button';
import { formatAge, localIsoDate } from '@/features/training/domain/dates';
import { useAvailableTrainings, useCycleTrainings } from '@/features/training/queries';
import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type CycleListProps = {
  /** A training was tapped: open its detail. */
  onSelect: (cycleId: number, templateId: number) => void;
  /** The training scheduled for today was tapped: open its workout. */
  onExecute: (date: string) => void;
};

/** Active cycles with their trainings (TRAIN-52, TRAIN-54..57). */
export function CycleList({ onSelect, onExecute }: CycleListProps) {
  const cycles = useCycleTrainings();
  // Read once per mount: the age is a coarse label, and a render must stay pure.
  const [mountedAt] = useState(() => Date.now());
  const today = localIsoDate(new Date());
  const available = useAvailableTrainings(today);
  const { colors, spacing, radius, typography } = useTheme();
  const scheduled = available.data?.data;

  const content = { padding: spacing.lg, gap: spacing.lg };
  const message = (text: string) => (
    <Text accessibilityRole="alert" style={[typography.body, styles.centered, { color: colors.text }]}>
      {text}
    </Text>
  );

  if (cycles.isPending) {
    return (
      <View style={[styles.fill, styles.middle]}>
        <ActivityIndicator accessibilityLabel="Carregando treinos" color={colors.primary} size="large" />
      </View>
    );
  }

  if (!cycles.data) {
    return (
      <ScrollView contentContainerStyle={content}>
        {message('Não foi possível carregar os treinos.')}
        <Button label="Tentar de novo" onPress={() => void cycles.refetch()} />
      </ScrollView>
    );
  }

  const { data, source, fetchedAt } = cycles.data;

  return (
    <ScrollView contentContainerStyle={content}>
      {source === 'cache' ? (
        <View style={{ gap: spacing.md }}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{`Atualizado há ${formatAge(mountedAt - fetchedAt)}`}</Text>
          <Button label="Tentar de novo" onPress={() => void cycles.refetch()} />
        </View>
      ) : null}

      {data.length === 0 ? message('Nenhum ciclo ativo. Fale com seu treinador.') : null}

      {data.map((cycle) => (
        <View key={cycle.cycle_id} testID={`cycle-${cycle.cycle_id}`} style={{ gap: spacing.md }}>
          <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
            {cycle.cycle_name}
          </Text>
          {cycle.trainings.map((training) => {
            const runsToday =
              scheduled?.scheduled_template_id === training.template_id && scheduled?.scheduled_cycle_id === cycle.cycle_id;
            return (
              <View
                key={training.template_id}
                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={[training.name, training.free ? null : `nível ${training.level}`, training.frequency, runsToday ? 'agendado para hoje' : null]
                    .filter(Boolean)
                    .join(', ')}
                  onPress={() => (runsToday ? onExecute(today) : onSelect(cycle.cycle_id, training.template_id))}
                  style={[styles.main, { padding: spacing.md, gap: spacing.xs }]}>
                  <Text style={[typography.body, styles.name, { color: colors.text }]}>{training.name}</Text>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>
                    {training.free ? FREE_HINT : `Nível ${training.level}`}
                  </Text>
                  {training.frequency ? <Text style={[typography.caption, { color: colors.textMuted }]}>{training.frequency}</Text> : null}
                  {runsToday ? <Text style={[typography.caption, styles.name, { color: colors.text }]}>Agendado para hoje</Text> : null}
                </Pressable>
                {runsToday ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Ver agendamentos de ${training.name}`}
                    onPress={() => onSelect(cycle.cycle_id, training.template_id)}
                    style={[styles.link, { paddingHorizontal: spacing.md }]}>
                    <Text style={[typography.body, { color: colors.primary }]}>Ver agendamentos</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  middle: { justifyContent: 'center' },
  centered: { textAlign: 'center' },
  card: { borderWidth: 1 },
  main: { minHeight: minTouch, justifyContent: 'center' },
  link: { minHeight: minTouch, justifyContent: 'center', alignSelf: 'flex-start' },
  name: { fontWeight: '600' },
});
