import { router, useLocalSearchParams, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StackHeader } from '@/components/navigation/stack-header';
import { Button } from '@/components/ui/button';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { TrainingDetail } from '@/features/training/components/training-detail';
import { useCycleTrainings } from '@/features/training/queries';
import { useTheme } from '@/theme/use-theme';

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

export default function TrainingDetailRoute() {
  const params = useLocalSearchParams<{ cycleId?: string | string[]; templateId?: string | string[] }>();
  const cycleId = first(params.cycleId);
  const templateId = first(params.templateId);
  const cycles = useCycleTrainings();
  const { colors, spacing, typography } = useTheme();

  const cycle = cycles.data?.data.find((item) => String(item.cycle_id) === cycleId);
  const training = cycle?.trainings.find((item) => String(item.template_id) === templateId);

  // The training name is the bar's title (NAV-14); the bar covers the top inset (NAV-23).
  const shell = (children: ReactNode) => (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <StackHeader title={training?.name ?? 'Treino'} parent="/treinos" />
      <View style={[styles.fill, { paddingTop: spacing.lg }]}>
        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
          <OfflineBanner />
        </View>
        {children}
      </View>
    </SafeAreaView>
  );
  const notice = (text: string, retry: boolean) =>
    shell(
      <View style={[styles.center, { padding: spacing.lg, gap: spacing.lg }]}>
        <Text accessibilityRole="alert" style={[typography.body, styles.text, { color: colors.text }]}>
          {text}
        </Text>
        {retry ? <Button label="Tentar de novo" onPress={() => void cycles.refetch()} /> : null}
      </View>,
    );

  if (cycles.isPending) {
    return shell(
      <View style={styles.center}>
        <ActivityIndicator accessibilityLabel="Carregando treino" color={colors.primary} size="large" />
      </View>,
    );
  }
  if (!cycles.data) return notice('Não foi possível carregar os treinos.', true);
  if (!cycle || !training) return notice('Treino não encontrado.', false);

  return shell(
    <TrainingDetail
      key={`${cycleId}/${templateId}`}
      cycle={cycle}
      training={training}
      cycles={cycles.data.data}
      onOpenTraining={(otherCycle, otherTemplate) => router.push(`/treinos/${otherCycle}/${otherTemplate}` as Href)}
      onExecute={(date) => router.push(`/training/${date}`)}
    />,
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, justifyContent: 'center' },
  text: { textAlign: 'center' },
});
