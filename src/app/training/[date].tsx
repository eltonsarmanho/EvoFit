import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { ExerciseCard } from '@/features/training/components/exercise-card';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { ProgressBar } from '@/features/training/components/progress-bar';
import { closeWorkout } from '@/features/training/draft-store';
import { useWorkout } from '@/features/training/use-workout';
import type { DayExercise } from '@/services/endpoints/diary';
import { useTheme } from '@/theme/use-theme';

const pad = (value: number) => String(value).padStart(2, '0');

/** `dd/mm/aaaa hh:mm` in the device's time zone. */
function formatDateTime(epochMs: number): string {
  const date = new Date(epochMs);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function TrainingRoute() {
  const params = useLocalSearchParams<{ date?: string | string[] }>();
  const date = (Array.isArray(params.date) ? params.date[0] : params.date) ?? '';
  const workout = useWorkout(date);
  const { colors, spacing, typography } = useTheme();
  const { width } = useWindowDimensions();
  const focused = useIsFocused();

  const listRef = useRef<FlatList<DayExercise>>(null);
  const [index, setIndex] = useState(0);
  const [reviewing, setReviewing] = useState(false);

  // Leaving the screen forgets the open workout; the stored draft stays on the device.
  useEffect(() => closeWorkout, []);
  // A finished workout that changes again goes back to the cards (state adjusted during render, not in an effect).
  const [wasAllSaved, setWasAllSaved] = useState(workout.allSaved);
  if (wasAllSaved !== workout.allSaved) {
    setWasAllSaved(workout.allSaved);
    if (!workout.allSaved) setReviewing(false);
  }

  const total = workout.exercises.length;
  const current = Math.min(index, Math.max(0, total - 1));

  const goTo = useCallback(
    (target: number) => {
      if (target < 0 || target >= total) return;
      setIndex(target);
      listRef.current?.scrollToIndex({ index: target, animated: true });
    },
    [total],
  );

  // Every block pads itself horizontally: the pager must span the full screen width to page correctly.
  const shell = (children: ReactNode) => (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <View style={[styles.fill, { paddingVertical: spacing.lg, gap: spacing.md }]}>{children}</View>
    </SafeAreaView>
  );
  const side = { paddingHorizontal: spacing.lg };

  if (workout.status === 'loading') {
    return shell(
      <View style={[styles.center, side]}>
        <ActivityIndicator accessibilityLabel="Carregando treino" color={colors.primary} size="large" />
      </View>,
    );
  }

  if (workout.status !== 'ready') {
    const canRetry = workout.status === 'error' || workout.status === 'offline-empty';
    return shell(
      <View style={[styles.center, side, { gap: spacing.lg }]}>
        <Text accessibilityRole="alert" style={[typography.body, styles.message, { color: colors.text }]}>
          {workout.message}
        </Text>
        {canRetry ? <Button label="Tentar de novo" onPress={() => void workout.refetch()} /> : null}
        <Button label="Voltar" onPress={leave} />
      </View>,
    );
  }

  if (workout.allSaved && !reviewing) {
    return shell(
      <View style={[styles.center, side, { gap: spacing.lg }]}>
        <Text accessibilityRole="header" style={[typography.title, styles.message, { color: colors.text }]}>
          Treino concluído
        </Text>
        <ProgressBar done={workout.progress.done} total={workout.progress.total} />
        <Button label="Revisar exercícios" onPress={() => setReviewing(true)} />
        <Button label="Voltar" onPress={leave} />
      </View>,
    );
  }

  return shell(
    <>
      <View style={[side, { gap: spacing.md }]}>
        <OfflineBanner />
        {workout.source === 'cache' && workout.fetchedAt !== null ? (
          <Text style={[typography.caption, { color: colors.textMuted }]}>{`Dados de ${formatDateTime(workout.fetchedAt)}`}</Text>
        ) : null}
        {workout.training ? (
          <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
            {workout.training.type}
          </Text>
        ) : null}
        <ProgressBar done={workout.progress.done} total={workout.progress.total} />
        <Text style={[typography.caption, { color: colors.textMuted }]}>{`Exercício ${current + 1} de ${total}`}</Text>
      </View>

      <FlatList
        ref={listRef}
        testID="exercise-pager"
        style={styles.fill}
        data={workout.exercises}
        keyExtractor={(item) => String(item.id)}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, position) => ({ length: width, offset: width * position, index: position })}
        onMomentumScrollEnd={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / width);
          setIndex(Math.min(Math.max(next, 0), Math.max(0, total - 1)));
        }}
        renderItem={({ item, index: position }) => (
          <View style={{ width }}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={side}>
              <ExerciseCard exercise={item} onConcluded={() => goTo(position + 1)} active={position === current && focused} />
            </ScrollView>
          </View>
        )}
      />

      <View style={[styles.nav, side, { gap: spacing.md }]}>
        <View style={styles.fill}>
          <Button label="Anterior" onPress={() => goTo(current - 1)} disabled={current === 0} />
        </View>
        <View style={styles.fill}>
          <Button label="Próximo" onPress={() => goTo(current + 1)} disabled={current >= total - 1} />
        </View>
      </View>
    </>,
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, justifyContent: 'center' },
  message: { textAlign: 'center' },
  nav: { flexDirection: 'row' },
});
