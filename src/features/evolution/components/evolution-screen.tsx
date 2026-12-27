import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { ScreenTitle } from '@/components/ui/screen-title';
import { StatusMessage } from '@/components/ui/status-message';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { BodyView } from '@/features/evolution/components/body-view';
import { CargasView } from '@/features/evolution/components/cargas-view';
import { sortMeasurements } from '@/features/evolution/domain/body';
import {
  EditMeasurementForm,
  MeasurementForm,
} from '@/features/evolution/components/measurement-form';
import { TrainingView } from '@/features/evolution/components/training-view';
import {
  DEFAULT_PERIOD,
  useBodyHistory,
  useTrainingReads,
} from '@/features/evolution/queries';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { trainingKeys } from '@/features/training/queries';
import type { Measurement } from '@/services/endpoints/body-composition';
import { useTheme } from '@/theme/use-theme';

const MODES = [
  { id: 'loads', label: 'Cargas' },
  { id: 'training', label: 'Esforço' },
  { id: 'body', label: 'Corpo' },
] as const;
type Mode = (typeof MODES)[number]['id'];

/**
 * The Evolução tab: Cargas, Esforço and Corpo views, the offline notice and the "Atualizado há" label of Corpo
 * (the others draw their own), pull to refresh that reloads only that view, and the measurement forms (new, edit)
 * opened from Corpo (UXS-26, EVO-18, EVO-19, ECL-08).
 */
export function EvolutionScreen() {
  const { colors, spacing } = useTheme();
  const [mode, setMode] = useState<Mode>('loads');
  const [days, setDays] = useState<number>(DEFAULT_PERIOD);
  // `measurement` null is the form of a new one.
  const [form, setForm] = useState<{ measurement: Measurement | null } | null>(
    null,
  );
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(
    null,
  );
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [refreshing, setRefreshing] = useState(false);
  // A save or delete in flight holds its form: the selector and the Android back do nothing (ECL-13).
  const [busy, setBusy] = useState(false);
  const reads = useTrainingReads(days);
  const body = useBodyHistory();
  const queryClient = useQueryClient();
  // Each pull to refresh of Cargas reads the sessions of the chosen training again.
  const [refresh, setRefresh] = useState(0);

  // Esforço draws its own label, since it knows what content it holds while a period changes (EVO-18).
  const stale =
    mode === 'body' && body.data?.source === 'cache'
      ? body.data.fetchedAt
      : null;

  /** Reloads the blocks of the active view; settles when all end, failed ones included (EVO-19). */
  const reload = async () => {
    if (mode === 'loads') {
      setRefresh((previous) => previous + 1);
      await queryClient.refetchQueries({ queryKey: trainingKeys.cycleTrainings });
      return;
    }
    const active = mode === 'training' ? [reads.load, reads.intensity, reads.weekly] : [body];
    await Promise.allSettled(active.map((read) => read.refetch()));
  };
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await reload();
    } finally {
      setRefreshing(false);
    }
  };
  const changeMode = (next: Mode) => {
    setMode(next);
    setForm(null);
    setNotice(null);
  };
  // A form opens and closes in place of the list: back to the top so the title, or the result, is in view.
  const toTop = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const openForm = (measurement: Measurement | null) => {
    setNotice(null);
    setForm({ measurement });
    toTop();
  };
  const closeForm = useCallback((result: { text: string; ok: boolean } | null) => {
    setForm(null);
    setNotice(result);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, []);
  const onDone = useCallback(
    (text: string, ok: boolean) => closeForm({ text, ok }),
    [closeForm],
  );

  // Android's system back closes an open form instead of leaving the tab (Android navigation guidelines).
  const formOpen = form !== null;
  useFocusEffect(
    useCallback(() => {
      if (!formOpen) return;
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (!busy) closeForm(null);
          return true;
        },
      );
      return () => subscription.remove();
    }, [formOpen, busy, closeForm]),
  );

  // Only a fresh answer of the server proves a measurement is gone, never the stored copy.
  const editing = form?.measurement ?? null;
  const weighed = sortMeasurements(body.data?.data.measurements ?? []).find((m) => m.weight != null);
  const last = weighed?.weight != null ? { weight: weighed.weight, date: weighed.measurement_date } : null;
  const gone =
    editing !== null &&
    body.data?.source === 'network' &&
    !body.data.data.measurements.some((m) => m.id === editing.id);

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <ScrollView
          ref={scroll}
          testID="evolution-scroll"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void onRefresh()}
              tintColor={colors.primary}
            />
          }
        >
          <ScreenTitle title="Evolução" onRefresh={() => void onRefresh()} />
          <OfflineBanner />
          {stale !== null ? (
            <StaleLabel
              key={stale}
              fetchedAt={stale}
              onRetry={() => void reload()}
            />
          ) : null}
          <SegmentedControl
            options={MODES}
            value={mode}
            onChange={changeMode}
            disabled={busy}
          />
          {mode === 'loads' ? (
            <CargasView refresh={refresh} />
          ) : mode === 'training' ? (
            <>
              <TrainingView days={days} onChangeDays={setDays} reads={reads} />
              {/* TEMPORARY design lab (EVI-01), never in a store build. */}
              {__DEV__ ? (
                <Button label="Laboratório de design" variant="secondary" onPress={() => router.push('/laboratorio-evolucao')} />
              ) : null}
            </>
          ) : editing ? (
            <EditMeasurementForm
              key={editing.id}
              measurement={editing}
              gone={gone}
              onDone={onDone}
              onCancel={() => closeForm(null)}
              onBusyChange={setBusy}
            />
          ) : (
            <>
              <StatusMessage message={notice?.text} tone={notice?.ok ? 'success' : 'danger'} />
              <BodyView
                read={body}
                onRegister={() => openForm(null)}
                onEdit={openForm}
              />
              {form ? (
                <MeasurementForm
                  last={last}
                  onCancel={() => closeForm(null)}
                  onRegistered={(message) => onDone(message, true)}
                  onBusyChange={setBusy}
                />
              ) : null}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
