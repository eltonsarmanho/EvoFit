import { router, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CycleList } from '@/features/training/components/cycle-list';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { useTheme } from '@/theme/use-theme';

export default function WorkoutsRoute() {
  const { colors, spacing, typography } = useTheme();

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <View style={[styles.fill, { paddingTop: spacing.lg }]}>
        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
          <Text accessibilityRole="header" style={[typography.title, { color: colors.text }]}>
            Treinos
          </Text>
          <OfflineBanner />
        </View>
        <CycleList
          onSelect={(cycleId, templateId) => router.push(`/treinos/${cycleId}/${templateId}` as Href)}
          onExecute={(date) => router.push(`/training/${date}`)}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
