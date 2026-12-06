import type { UseQueryResult } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { BarList } from "@/components/charts/bar-list";
import { LineChart } from "@/components/charts/line-chart";
import { StackedBars } from "@/components/charts/stacked-bars";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  downsample,
  intensityRows,
  intensitySummary,
  latestLoad,
  loadStatusText,
  loadSummary,
  weeklyStacks,
  weeklySummary,
} from "@/features/evolution/domain/charts";
import { formatDate, formatNumber } from "@/features/evolution/domain/format";
import { PERIODS, type TrainingReads } from "@/features/evolution/queries";
import type { Sourced } from "@/features/training/queries";
import { useTheme } from "@/theme/use-theme";
import type { ThemeColors } from "@/theme/tokens";

export const EMPTY_TEXT =
  "Sem atividades de dispositivo neste período. Conecte seu relógio pelo site para ver sua carga.";
export const ADVICE_TEXT = "Orientação geral; fale com seu treinador.";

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
  days: number;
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
function Block<T>({ title, query, days, render }: BlockProps<T>) {
  const { colors, spacing, radius, typography } = useTheme();
  const shown = useShown(query, days);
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

  return (
    <View style={{ gap: spacing.lg }}>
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
        days={days}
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
                  formatValue={(value) => formatNumber(value)}
                  formatDate={formatDate}
                  includeZero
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
        days={days}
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
        days={days}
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
                  segments: stack.segments.map((segment) => ({
                    key: String(segment.zone),
                    label: segment.label,
                    value: segment.value,
                    color: zoneColor(segment.zone),
                  })),
                }))}
                formatValue={(value) => formatNumber(value)}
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
