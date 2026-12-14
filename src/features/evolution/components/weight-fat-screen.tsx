import { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LineChart } from '@/components/charts/line-chart';
import { StackHeader } from '@/components/navigation/stack-header';
import { Button } from '@/components/ui/button';
import { StaleLabel } from '@/features/diary/components/stale-label';
import {
  fatSeries,
  seriesSummary,
  sortMeasurements,
  weightSeries,
  type SeriesPoint,
} from '@/features/evolution/domain/body';
import { downsample } from '@/features/evolution/domain/charts';
import { formatDate, formatNumber } from '@/features/evolution/domain/format';
import { useBodyHistory } from '@/features/evolution/queries';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { formatBrDate } from '@/features/training/domain/dates';
import { BODY_HISTORY_LIMIT, type BodyHistory } from '@/services/endpoints/body-composition';
import { fonts, type ThemeColors } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export const WEIGHT_FAT_COPY = {
  title: 'Peso e gordura',
  empty: 'Nenhuma medição registrada ainda.',
  noWeight: 'Nenhuma medição com peso.',
  noFat: 'Nenhuma medição com gordura corporal. Informe o valor em "Registrar medição" para ver o gráfico.',
  scales: 'Os dois gráficos usam as mesmas datas. Cada um tem a sua escala: peso em kg e gordura em %.',
  failed: 'Não foi possível carregar as medições.',
} as const;

/** The history of weight and body fat, one chart above the other on the same dates (BFIG-10). */
export function WeightFatScreen() {
  const { colors, spacing, typography } = useTheme();
  const read = useBodyHistory();
  // Only the gesture turns the indicator on: the read made on opening the screen stays quiet.
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    try {
      await read.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  let content;
  if (read.data) {
    content =
      read.data.data.measurements.length === 0 ? (
        <Text style={[typography.body, { color: colors.textMuted }]}>{WEIGHT_FAT_COPY.empty}</Text>
      ) : (
        <History history={read.data.data} />
      );
  } else if (read.isError) {
    content = (
      <View style={{ gap: spacing.md }}>
        <Text accessibilityRole="alert" style={[typography.body, { color: colors.text }]}>
          {WEIGHT_FAT_COPY.failed}
        </Text>
        <Button label="Tentar de novo" onPress={() => void read.refetch()} />
      </View>
    );
  } else {
    content = <ActivityIndicator accessibilityLabel="Carregando medições" color={colors.primary} size="large" />;
  }

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <StackHeader title={WEIGHT_FAT_COPY.title} parent="/evolucao" backTitle="Voltar" />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />
        }>
        <OfflineBanner />
        {read.data?.source === 'cache' ? (
          <StaleLabel fetchedAt={read.data.fetchedAt} onRetry={() => void read.refetch()} />
        ) : null}
        {content}
      </ScrollView>
    </SafeAreaView>
  );
}

function History({ history }: { history: BodyHistory }) {
  const { colors, spacing, radius, typography } = useTheme();
  const weight = weightSeries(history.measurements);
  const fat = fatSeries(history.measurements);
  const dates = [...weight, ...fat].map((point) => point.date).sort();
  // One period for both charts, so a day sits at the same place in the two.
  const domain: [string, string] | undefined = dates.length ? [dates[0], dates[dates.length - 1]] : undefined;
  const list = sortMeasurements(history.measurements);
  const card = {
    borderWidth: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
  } as const;

  return (
    <View style={{ gap: spacing.lg }}>
      {weight.length && fat.length ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>{WEIGHT_FAT_COPY.scales}</Text>
      ) : null}
      <View style={card}>
        <Chart
          title="Peso"
          unit="kg"
          suffix=" kg"
          color="link"
          series={weight}
          domain={domain}
          none={WEIGHT_FAT_COPY.noWeight}
        />
      </View>
      <View style={card}>
        <Chart
          title="Gordura corporal"
          unit="%"
          suffix="%"
          color="zone3"
          series={fat}
          domain={domain}
          none={WEIGHT_FAT_COPY.noFat}
        />
      </View>
      <View style={card}>
        <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
          Valores
        </Text>
        {list.length >= BODY_HISTORY_LIMIT ? (
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {`Só as ${BODY_HISTORY_LIMIT} medições mais recentes aparecem.`}
          </Text>
        ) : null}
        {list.map((m) => {
          const weighed = m.weight != null ? `${formatNumber(m.weight)} kg` : 'sem peso';
          const fatText =
            m.body_fat_percentage != null ? `${formatNumber(m.body_fat_percentage)}% de gordura` : 'sem gordura';
          return (
            <View key={m.id} accessible style={[styles.row, { columnGap: spacing.md }]}>
              <Text style={[typography.body, { color: colors.textMuted }]}>{formatBrDate(m.measurement_date)}</Text>
              <Text style={[typography.body, { color: colors.text }]}>{`${weighed} · ${fatText}`}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** A title, the latest value with its date, where it started and the line. */
function Chart({
  title,
  unit,
  suffix,
  color,
  series,
  domain,
  none,
}: {
  title: string;
  unit: string;
  suffix: string;
  color: keyof ThemeColors;
  series: SeriesPoint[];
  domain: [string, string] | undefined;
  none: string;
}) {
  const { colors, typography } = useTheme();
  const first = series[0];
  const last = series[series.length - 1];
  const value = (number: number) => `${formatNumber(number)}${suffix}`;

  return (
    <>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        {title}
      </Text>
      {last ? (
        <>
          <View accessible>
            <Text style={[typography.title, { color: colors.text }]}>{value(last.value)}</Text>
            <Text style={[typography.body, styles.medium, { color: colors.textMuted }]}>
              {`Medido em ${formatBrDate(last.date)}.`}
              {series.length > 1 ? ` Em ${formatBrDate(first.date)} era ${value(first.value)}.` : ''}
            </Text>
          </View>
          <LineChart
            series={[{ name: `${title} (${unit})`, color, points: downsample(series).map((p) => ({ x: p.date, y: p.value })) }]}
            accessibilityLabel={seriesSummary(title, suffix, series)}
            formatValue={(number) => formatNumber(number)}
            formatDate={formatDate}
            domain={domain}
          />
        </>
      ) : (
        <Text style={[typography.body, { color: colors.textMuted }]}>{none}</Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  medium: { fontFamily: fonts.textMedium },
});
