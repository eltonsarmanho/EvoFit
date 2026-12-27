import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppLogo } from '@/components/brand/app-logo';
import { ScreenTitle } from '@/components/ui/screen-title';
import { UndoToast } from '@/components/ui/undo-toast';
import { DaySheet } from '@/features/diary/components/day-sheet';
import { useScheduleUndo } from '@/features/diary/use-schedule-undo';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { greeting } from '@/features/auth/greeting';
import { useSession } from '@/features/auth/session';
import { RecentList } from '@/features/home/components/recent-list';
import { TodayCard } from '@/features/home/components/today-card';
import { WatchesCard } from '@/features/home/components/watches-card';
import { WeekCard } from '@/features/home/components/week-card';
import { UpdateCard } from '@/features/app-update/update-card';
import { NoticeBell } from '@/features/notices/notice-bell';
import { useHome } from '@/features/home/use-home';
import { useProfile } from '@/features/profile/queries';
import { autoSyncGarmin } from '@/features/garmin/use-garmin-auto-sync';
import { autoSyncPolar } from '@/features/profile/polar';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { useTheme } from '@/theme/use-theme';

/**
 * The Início: greeting, the responsible trainer, today's workout, the week, the latest workouts and the student's watch, with
 * pull to refresh. "Sair" lives in the Perfil tab (PROF-07).
 */
export function HomeScreen() {
  const { colors, spacing, typography } = useTheme();
  const name = useSession((state) => state.session?.user.name ?? null);
  const userId = useSession((state) => (state.session ? String(state.session.user.id) : null));
  const home = useHome();
  const profile = useProfile();
  const trainer = profile.data?.data.trainer_name?.trim();
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const undo = useScheduleUndo();

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      // The name rarely changes, so a slow profile read never holds the indicator.
      void profile.refetch();
      // The watches sync too, in the background. The card of the connected watch tells its progress.
      if (userId !== null) {
        void autoSyncGarmin(userId, true);
        void autoSyncPolar(userId, true);
      }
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
        <View style={styles.top}>
          <AppLogo />
          <NoticeBell />
        </View>
        <UpdateCard />
        <View style={{ gap: spacing.xs }}>
          <ScreenTitle title={greeting(name)} onRefresh={() => void onRefresh()} />
          {/* No line limit: a long name wraps instead of being cut, also with large fonts. */}
          {trainer ? <Text style={[typography.body, { color: colors.textMuted }]}>Professor responsável: {trainer}</Text> : null}
        </View>
        <OfflineBanner />
        {home.stale !== null ? <StaleLabel fetchedAt={home.stale} onRetry={home.retry} /> : null}
        <TodayCard status={home.status.today} card={home.todayCard} training={home.todayTraining} today={home.today} next={home.next} onRetry={home.retry} />
        <WeekCard
          status={home.status.week}
          week={home.week}
          onRetry={home.retry}
          onPressDay={(date) => {
            undo.dismiss();
            setSheet(date);
          }}
        />
        <View>
          <RecentList recent={home.recent} hidden={home.todayCard.kind === 'concluded'} />
          <WatchesCard />
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: spacing.lg }}>
        <UndoToast message={undo.notice?.message ?? null} onUndo={undo.notice?.onUndo} />
      </View>
      {sheet ? (
        <DaySheet
          date={sheet}
          onClose={() => setSheet(null)}
          onScheduled={(date, name) => {
            setSheet(null);
            undo.scheduled(date, name);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
