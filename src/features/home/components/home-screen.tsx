import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StaleLabel } from '@/features/diary/components/stale-label';
import { greeting } from '@/features/auth/greeting';
import { useSession } from '@/features/auth/session';
import { RecentList } from '@/features/home/components/recent-list';
import { TodayCard } from '@/features/home/components/today-card';
import { WeekCard } from '@/features/home/components/week-card';
import { useHome } from '@/features/home/use-home';
import { GarminCard } from '@/features/garmin/components/garmin-card';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { useTheme } from '@/theme/use-theme';

/**
 * The Início: greeting, today's workout, the week and the latest workouts, with pull to refresh. "Sair"
 * lives in the Perfil tab (PROF-07).
 */
export function HomeScreen() {
  const { colors, spacing, typography } = useTheme();
  const name = useSession((state) => state.session?.user.name ?? null);
  const home = useHome();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await home.refresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollView
        testID="home-scroll"
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={colors.primary} />}>
        <Text numberOfLines={1} ellipsizeMode="tail" style={[typography.title, { color: colors.text }]}>
          {greeting(name)}
        </Text>
        <OfflineBanner />
        {home.stale !== null ? <StaleLabel fetchedAt={home.stale} onRetry={home.retry} /> : null}
        <TodayCard status={home.status.today} card={home.todayCard} today={home.today} next={home.next} onRetry={home.retry} />
        <WeekCard status={home.status.week} week={home.week} onRetry={home.retry} />
        <RecentList recent={home.recent} />
        <GarminCard />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
