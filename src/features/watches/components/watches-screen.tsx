import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StackHeader } from '@/components/navigation/stack-header';
import { GarminCard } from '@/features/garmin/components/garmin-card';
import { useGarminState } from '@/features/garmin/sync';
import { PolarCard } from '@/features/profile/components/polar-card';
import { usePolarState } from '@/features/profile/polar';
import { WatchNotice } from '@/features/watches/components/watch-notice';
import { WATCH_COPY } from '@/features/watches/copy';
import { watchesView } from '@/features/watches/domain';
import { useTheme } from '@/theme/use-theme';

/** "Relógios": the choice between Garmin and Polar, each entry opening that watch's screen (WATCH-06). */
export function WatchesScreen() {
  const { colors, spacing, typography } = useTheme();
  const view = watchesView(useGarminState().data, usePolarState().data);

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <StackHeader title={WATCH_COPY.screenTitle} parent="/" backTitle="Voltar" />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
        <Text style={[typography.body, { color: colors.textMuted }]}>{WATCH_COPY.choose}</Text>
        <GarminCard />
        <PolarCard />
        {view.kind === 'connected' ? <WatchNotice /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
