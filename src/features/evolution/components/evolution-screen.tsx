import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState, type ComponentRef } from "react";
import {
  BackHandler,
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { StaleLabel } from "@/features/diary/components/stale-label";
import { BodyView } from "@/features/evolution/components/body-view";
import {
  EditMeasurementForm,
  MeasurementForm,
} from "@/features/evolution/components/measurement-form";
import { TrainingView } from "@/features/evolution/components/training-view";
import {
  DEFAULT_PERIOD,
  useBodyHistory,
  useTrainingReads,
} from "@/features/evolution/queries";
import { OfflineBanner } from "@/features/training/components/offline-banner";
import type { Measurement } from "@/services/endpoints/body-composition";
import { useTheme } from "@/theme/use-theme";

const MODES = [
  { id: "training", label: "Treino" },
  { id: "body", label: "Corpo" },
] as const;
type Mode = (typeof MODES)[number]["id"];

/**
 * The Evolução tab: Treino and Corpo views, the offline notice and the "Atualizado há" label of Corpo
 * (Treino draws its own), pull to refresh that reloads only that view, and the measurement forms (new, edit) opened
 * from Corpo (EVO-01, EVO-18, EVO-19, ECL-08).
 */
export function EvolutionScreen() {
  const { colors, spacing, typography } = useTheme();
  const [mode, setMode] = useState<Mode>("training");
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

  const active =
    mode === "training" ? [reads.load, reads.intensity, reads.weekly] : [body];
  // Treino draws its own label, since it knows what content it holds while a period changes (EVO-18).
  const stale =
    mode === "body" && body.data?.source === "cache"
      ? body.data.fetchedAt
      : null;

  /** Reloads the blocks of the active view; settles when all end, failed ones included (EVO-19). */
  const reload = async () => {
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
        "hardwareBackPress",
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
  const gone =
    editing !== null &&
    body.data?.source === "network" &&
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
          <Text
            accessibilityRole="header"
            style={[typography.title, { color: colors.text }]}
          >
            Evolução
          </Text>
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
          {mode === "training" ? (
            <TrainingView days={days} onChangeDays={setDays} reads={reads} />
          ) : editing ? (
            <EditMeasurementForm
              key={editing.id}
              measurement={editing}
              gone={gone}
              onDone={onDone}
              onCancel={() => closeForm(null)}
              onBusyChange={setBusy}
            />
          ) : form ? (
            <MeasurementForm
              onCancel={() => closeForm(null)}
              onRegistered={(message) => onDone(message, true)}
              onBusyChange={setBusy}
            />
          ) : (
            <>
              {notice ? (
                <Text
                  accessibilityRole="alert"
                  style={[
                    typography.body,
                    { color: notice.ok ? colors.success : colors.danger },
                  ]}
                >
                  {notice.text}
                </Text>
              ) : null}
              <BodyView
                read={body}
                onRegister={() => openForm(null)}
                onEdit={openForm}
              />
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
