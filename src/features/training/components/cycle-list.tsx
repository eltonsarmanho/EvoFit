import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FREE_HINT } from '@/features/free-training/domain';
import { Button } from '@/components/ui/button';
import { formatAge } from '@/features/training/domain/dates';
import { useCycleTrainings } from '@/features/training/queries';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type CycleListProps = {
  /** A training was tapped: open its structure. */
  onSelect: (cycleId: number, templateId: number) => void;
};

/** Active cycles with their trainings (TRAIN-52, TRAIN-54, SCHD-02). */
export function CycleList({ onSelect }: CycleListProps) {
  const cycles = useCycleTrainings();
  // Read once per mount: the age is a coarse label, and a render must stay pure.
  const [mountedAt] = useState(() => Date.now());
  const { colors, spacing, radius, typography } = useTheme();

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
          {cycle.trainings.map((training) => (
            <View
              key={training.template_id}
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={[training.name, training.free ? null : `nível ${training.level}`, training.frequency]
                  .filter(Boolean)
                  .join(', ')}
                onPress={() => onSelect(cycle.cycle_id, training.template_id)}
                style={[styles.main, { padding: spacing.md, gap: spacing.xs }]}>
                <Text style={[typography.body, styles.name, { color: colors.text }]}>{training.name}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {training.free ? FREE_HINT : `Nível ${training.level}`}
                </Text>
                {training.frequency ? <Text style={[typography.caption, { color: colors.textMuted }]}>{training.frequency}</Text> : null}
              </Pressable>
            </View>
          ))}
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
  name: { fontFamily: fonts.textSemibold },
});
