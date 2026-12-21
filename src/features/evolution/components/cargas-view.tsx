import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ProgressionList } from '@/features/diary/components/progression-list';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { trainingKeys, useCycleTrainings } from '@/features/training/queries';
import { useTheme } from '@/theme/use-theme';

/** The loads of each training of the active cycles, first record against last (UXS-26, DIARY-28). */
export function CargasView({ refresh }: { refresh: number }) {
  const { colors, spacing, typography } = useTheme();
  const cycles = useCycleTrainings();
  const queryClient = useQueryClient();

  // Coming back after a workout reloads the concluded dates. The first focus is the mount, which already loads them.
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

  if (cycles.data) {
    const { data, source, fetchedAt } = cycles.data;
    return (
      <View style={{ gap: spacing.lg }}>
        {source === 'cache' ? <StaleLabel fetchedAt={fetchedAt} onRetry={() => void cycles.refetch()} /> : null}
        <ProgressionList cycles={data} refresh={refresh} />
      </View>
    );
  }
  if (cycles.isError) {
    return (
      <View style={{ gap: spacing.lg }}>
        <Text accessibilityRole="alert" style={[typography.body, styles.centered, { color: colors.text }]}>
          Não foi possível carregar as cargas. Tente de novo.
        </Text>
        <Button label="Tentar de novo" onPress={() => void cycles.refetch()} />
      </View>
    );
  }
  return <ActivityIndicator accessibilityLabel="Carregando cargas" color={colors.primary} size="large" />;
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
});
