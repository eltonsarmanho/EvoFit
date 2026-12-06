import { router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { DayDetail } from '@/features/diary/components/day-detail';
import { useDayRemoval } from '@/features/diary/use-day-removal';
import { useDayDetail } from '@/features/diary/use-day-detail';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { useTheme } from '@/theme/use-theme';

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/diario' as Href);
}

export default function DayRoute() {
  const params = useLocalSearchParams<{ date?: string | string[] }>();
  const date = (Array.isArray(params.date) ? params.date[0] : params.date) ?? '';
  const detail = useDayDetail(date);
  const removal = useDayRemoval(date, detail);
  const { colors, spacing, typography } = useTheme();

  // Coming back from `training/<date>` reloads the day; the first focus is the mount, which already loads it.
  const latest = useRef(detail);
  useEffect(() => {
    latest.current = detail;
  });
  const mounted = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!mounted.current) {
        mounted.current = true;
        return;
      }
      const current = latest.current;
      if (current.status === 'ready' || current.status === 'none' || current.status === 'error') current.refetch();
    }, []),
  );

  let body: ReactNode;
  if (detail.status === 'invalid') {
    body = (
      <Text accessibilityRole="alert" style={[typography.body, styles.centered, { color: colors.text }]}>
        Data inválida.
      </Text>
    );
  } else if (detail.status === 'loading') {
    body = <ActivityIndicator accessibilityLabel="Carregando dia" color={colors.primary} size="large" />;
  } else {
    body = (
      <DayDetail
        date={date}
        detail={detail}
        removal={removal}
        onOpenTraining={(value) => router.push(`/training/${value}`)}
      />
    );
  }

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <OfflineBanner />
        {body}
        <View>
          <Button label="Voltar" onPress={leave} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { textAlign: 'center' },
});
