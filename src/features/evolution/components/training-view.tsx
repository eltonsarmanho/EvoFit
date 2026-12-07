import type { UseQueryResult } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { BarList } from "@/components/charts/bar-list";
import { LineChart } from "@/components/charts/line-chart";
import { StackedBars } from "@/components/charts/stacked-bars";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StaleLabel } from "@/features/diary/components/stale-label";
import {
  downsample,
  intensityRows,
  intensitySummary,
  latestLoad,
  loadStatusText,
  loadSummary,
  weekDetail,
  weeklyStacks,
  weeklySummary,
} from "@/features/evolution/domain/charts";
import { zoneTitle } from "@/features/evolution/domain/copy";
import { formatDate, formatNumber } from "@/features/evolution/domain/format";
import { PERIODS, type TrainingReads } from "@/features/evolution/queries";
import { localIsoDate } from "@/features/training/domain/dates";
import type { Sourced } from "@/features/training/queries";
import type { ThemeColors } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";

export const EMPTY_TEXT =
  "Sem atividades de dispositivo neste período. Conecte seu relógio pelo site para ver sua carga.";
export const ADVICE_TEXT = "Orientação geral: fale com seu treinador.";

const zoneColor = (zone: number) => `zone${zone}` as keyof ThemeColors;

type Shown<T> = { days: number; read: Sourced<T> };

/**
 * What a block draws: the answer of the period asked, or, while that answer is on its way, the last one
 * with its own period, never a mix (EVO-05). A failure drops the old content for the error (EVO-06).
 */
function useShown<T>(
  query: UseQueryResult<Sourced<T>, unknown>,
  days: number,
): Shown<T> | null {
  const [held, setHeld] = useState<Shown<T> | null>(null);
  if (query.data && held?.read !== query.data)
    setHeld({ days, read: query.data });
  if (query.data) return { days, read: query.data };
  return query.isError ? null : held;
}

type BlockProps<T> = {
  title: string;
  query: UseQueryResult<Sourced<T>, unknown>;
  shown: Shown<T> | null;
  /**
   * The content for the data and the period it belongs to, or `null` when there is nothing to draw. `summary`
   * is the text alternative read with the title when the drawing has no label of its own (EVO-07).
   */
  render: (
    data: T,
    days: number,
  ) => { node: ReactNode; summary?: string } | null;
};

/** One chart in its four states, independent of the others, with the period of what it draws (EVO-05, EVO-06). */
function Block<T>({ title, query, shown, render }: BlockProps<T>) {
  const { colors, spacing, radius, typography } = useTheme();
  const content = shown ? render(shown.read.data, shown.days) : null;
  const switching = shown !== null && query.isPending;

  let body: ReactNode;
  if (shown) {
    body = (
      <>
        {switching ? (
          <ActivityIndicator
            accessibilityLabel={`Atualizando ${title}`}
            color={colors.primary}
          />
        ) : null}
        {content ? (
          content.node
        ) : (
          <Text style={[typography.body, { color: colors.textMuted }]}>
            {EMPTY_TEXT}
          </Text>
        )}
      </>
    );
  } else if (query.isError) {
    body = (
      <View style={{ gap: spacing.md }}>
        <Text
          accessibilityRole="alert"
          style={[typography.body, { color: colors.text }]}
        >
          Não foi possível carregar este gráfico.
        </Text>
        <Button label="Tentar de novo" onPress={() => void query.refetch()} />
      </View>
    );
  } else {
    body = (
      <ActivityIndicator
        accessibilityLabel={`Carregando ${title}`}
        color={colors.primary}
        size="large"
      />
    );
  }

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.md,
          gap: spacing.md,
        },
      ]}
    >
      <Heading title={title} summary={content?.summary} />
      {shown ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {`Últimos ${shown.days} dias`}
        </Text>
      ) : null}
      {body}
    </View>
  );
}

function Heading({ title, summary }: { title: string; summary?: string }) {
  const { colors, typography } = useTheme();
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel={summary ? `${title}. ${summary}` : title}
      style={[typography.heading, { color: colors.text }]}
    >
      {title}
    </Text>
  );
}

type TrainingViewProps = {
  days: number;
  onChangeDays: (days: number) => void;
  reads: TrainingReads;
};

/** The Treino view: period, load (acute x chronic with status), intensity and weekly load (EVO-02..07). */
export function TrainingView({ days, onChangeDays, reads }: TrainingViewProps) {
  const { colors, spacing, typography } = useTheme();
  const load = useShown(reads.load, days);
  const intensity = useShown(reads.intensity, days);
  const weekly = useShown(reads.weekly, days);
  // The label follows what is on screen, held content included, not only the reads of the period asked (EVO-18).
  const copies = [load, intensity, weekly].flatMap((shown) =>
    shown?.read.source === "cache" ? [shown.read.fetchedAt] : [],
  );
  const stale = copies.length > 0 ? Math.min(...copies) : null;
  const today = localIsoDate(new Date());
  const reload = () =>
    void Promise.allSettled(
      [reads.load, reads.intensity, reads.weekly].map((read) => read.refetch()),
    );

  return (
    <View style={{ gap: spacing.lg }}>
      {stale !== null ? (
        <StaleLabel key={stale} fetchedAt={stale} onRetry={reload} />
      ) : null}
      <SegmentedControl
        options={PERIODS.map((period) => ({
          id: period,
          label: `${period} dias`,
        }))}
        value={days}
        onChange={onChangeDays}
      />
      <Block
        title="Carga de treino"
        query={reads.load}
        shown={load}
        render={(data, period) => {
          const last = latestLoad(data.data);
          if (last === null) return null;
          const sorted = downsample(
            [...data.data].sort((a, b) => a.date.localeCompare(b.date)),
          );
          const hasRatio = last.acwr !== null;
          return {
            node: (
              <View style={{ gap: spacing.md }}>
                <LineChart
                  series={[
                    {
                      name: "Carga aguda",
                      color: "primary",
                      points: sorted.map((p) => ({
                        x: p.date,
                        y: p.carga_aguda,
                      })),
                    },
                    {
                      name: "Carga crônica",
                      color: "primaryAccent",
                      points: sorted.map((p) => ({
                        x: p.date,
                        y: p.carga_cronica,
                      })),
                    },
                  ]}
                  accessibilityLabel={loadSummary(data.data, period)}
                  formatValue={(value) => formatNumber(value, 0)}
                  formatDate={formatDate}
                  includeZero
                  integerAxis
                  unit="pontos de esforço"
                />
                <View style={{ gap: spacing.xs }}>
                  <View style={[styles.statusRow, { gap: spacing.sm }]}>
                    <Text
                      style={[
                        typography.body,
                        styles.strong,
                        { color: colors.text },
                      ]}
                    >
                      {hasRatio
                        ? loadStatusText(last.status)
                        : loadStatusText("unknown")}
                    </Text>
                    <Text
                      style={[typography.caption, { color: colors.textMuted }]}
                    >{`em ${formatDate(last.date)}`}</Text>
                  </View>
                  {hasRatio ? (
                    <Text
                      style={[typography.body, { color: colors.text }]}
                    >{`ACWR ${formatNumber(last.acwr!)}`}</Text>
                  ) : null}
                  <Text
                    style={[typography.caption, { color: colors.textMuted }]}
                  >
                    {ADVICE_TEXT}
                  </Text>
                </View>
              </View>
            ),
          };
        }}
      />
      <Block
        title="Intensidade"
        query={reads.intensity}
        shown={intensity}
        render={(data, period) => {
          const rows = intensityRows(data.distribution);
          if (rows.length === 0) return null;
          return {
            summary: intensitySummary(rows, period),
            node: (
              <BarList
                rows={rows.map((row) => ({
                  key: String(row.zone),
                  label: row.label,
                  value: row.value,
                  color: zoneColor(row.zone),
                  accessibilityLabel: `${row.name}: ${formatNumber(row.value, 0)}`,
                }))}
                formatValue={(value) => formatNumber(value, 0)}
              />
            ),
          };
        }}
      />
      <Block
        title="Carga por semana"
        query={reads.weekly}
        shown={weekly}
        render={(data, period) => {
          const stacks = weeklyStacks(data.data);
          if (stacks.length === 0) return null;
          return {
            summary: weeklySummary(stacks, period),
            node: (
              <StackedBars
                columns={stacks.map((stack) => ({
                  key: stack.date,
                  label: formatDate(stack.date),
                  total: stack.total,
                  accessibilityLabel: weekDetail(stack, today).accessibilityLabel,
                  segments: stack.segments.map((segment) => ({
                    key: String(segment.zone),
                    label: zoneTitle(segment.zone),
                    value: segment.value,
                    color: zoneColor(segment.zone),
                  })),
                }))}
                formatValue={(value) => formatNumber(value, 0)}
                unit="pontos de esforço"
                axisCaption="semana de"
              />
            ),
          };
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  strong: { fontWeight: "600" },
  statusRow: { flexDirection: "row", alignItems: "baseline" },
});
