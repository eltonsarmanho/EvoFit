import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { StaleLabel } from "@/features/diary/components/stale-label";
import { BodyView } from "@/features/evolution/components/body-view";
import { MeasurementForm } from "@/features/evolution/components/measurement-form";
import { TrainingView } from "@/features/evolution/components/training-view";
import {
  DEFAULT_PERIOD,
  useBodyHistory,
  useTrainingReads,
} from "@/features/evolution/queries";
import { OfflineBanner } from "@/features/training/components/offline-banner";
import { useTheme } from "@/theme/use-theme";

const MODES = [
  { id: "training", label: "Treino" },
  { id: "body", label: "Corpo" },
] as const;
type Mode = (typeof MODES)[number]["id"];

/**
 * The Evolução tab: Treino and Corpo views, the offline notice and the "Atualizado há" label of Corpo
 * (Treino draws its own), pull to refresh that reloads only that view, and the measurement form opened from Corpo (EVO-01, EVO-18, EVO-19).
 */
export function EvolutionScreen() {
  const { colors, spacing, typography } = useTheme();
  const [mode, setMode] = useState<Mode>("training");
  const [days, setDays] = useState<number>(DEFAULT_PERIOD);
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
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
    setFormOpen(false);
    setNotice(null);
  };

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollView
        testID="evolution-scroll"
        keyboardShouldPersistTaps="handled"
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
        <SegmentedControl options={MODES} value={mode} onChange={changeMode} />
        {mode === "training" ? (
          <TrainingView days={days} onChangeDays={setDays} reads={reads} />
        ) : formOpen ? (
          <MeasurementForm
            onCancel={() => setFormOpen(false)}
            onRegistered={(message) => {
              setFormOpen(false);
              setNotice(message);
            }}
          />
        ) : (
          <>
            {notice ? (
              <Text
                accessibilityRole="alert"
                style={[typography.body, { color: colors.success }]}
              >
                {notice}
              </Text>
            ) : null}
            <BodyView
              read={body}
              onRegister={() => {
                setNotice(null);
                setFormOpen(true);
              }}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
