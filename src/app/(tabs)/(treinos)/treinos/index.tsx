import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TrainingsHeader } from '@/features/diary/components/trainings-header';
import { CycleList } from '@/features/training/components/cycle-list';
import { useTheme } from '@/theme/use-theme';

export default function WorkoutsRoute() {
  const { colors, spacing } = useTheme();

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <View style={[styles.fill, { paddingTop: spacing.lg }]}>
        <View style={{ paddingHorizontal: spacing.lg }}>
          <TrainingsHeader view="mine" />
        </View>
        <CycleList onSelect={(cycleId, templateId) => router.push(`/treinos/${cycleId}/${templateId}` as Href)} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
