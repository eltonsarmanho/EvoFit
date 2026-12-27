/**
 * TEMPORARY design lab (evolution-insights): nine alternatives for the three effort charts, over example data or
 * the student's own. Delete this folder and its route once the alternatives are chosen.
 */
import { useState, type ComponentType } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StackHeader } from '@/components/navigation/stack-header';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { EMPTY_TEXT } from '@/features/evolution/components/training-view';
import { fillWeeks, intensityRows, isOutdated, latestLoad, weeklyStacks } from '@/features/evolution/domain/charts';
import {
  earlierRows,
  intensityInsights,
  loadInsights,
  markWeeks,
  tail,
  weeklyHabit,
  weeklyInsights,
  type Insights,
} from '@/features/evolution/domain/insights';
import { PERIODS, useTrainingReads } from '@/features/evolution/queries';
import { localIsoDate } from '@/features/training/domain/dates';
import { useTheme } from '@/theme/use-theme';

import { ZoneLadder, ZoneLevels, ZoneStrip, type IntensityProps } from './intensity';
import { example, EXAMPLE_TODAY, SCENARIOS, type Reads, type ScenarioId } from './lab-data';
import { Body, InsightCard, Strong } from './parts';
import { RhythmArea, RhythmBars, RhythmScale, type RhythmProps } from './rhythm';
import { WeekColumns, WeekList, WeekTotals, type WeeksProps } from './weeks';

const CHARTS = [
  { id: 'rhythm', label: 'Ritmo' },
  { id: 'zones', label: 'Intensidade' },
  { id: 'weeks', label: 'Semanas' },
] as const;
type Chart = (typeof CHARTS)[number]['id'];

const VARIANTS = [
  { id: 'a', label: 'A' },
  { id: 'b', label: 'B' },
  { id: 'c', label: 'C' },
] as const;
type Variant = (typeof VARIANTS)[number]['id'];

type Choice<P> = Record<Variant, { name: string; view: ComponentType<P> }>;

const RHYTHM: Choice<RhythmProps> = {
  a: { name: 'Recente x habitual', view: RhythmBars },
  b: { name: 'Escala de ritmo', view: RhythmScale },
  c: { name: 'Área dia a dia', view: RhythmArea },
};
const ZONES: Choice<IntensityProps> = {
  a: { name: 'Barra inteira', view: ZoneStrip },
  b: { name: 'Escada de esforço', view: ZoneLadder },
  c: { name: 'Três grupos', view: ZoneLevels },
};
const WEEKS: Choice<WeeksProps> = {
  a: { name: 'Colunas por zona', view: WeekColumns },
  b: { name: 'Total por semana', view: WeekTotals },
  c: { name: 'Lista de semanas', view: WeekList },
};

type ContentProps = { chart: Chart; variant: Variant; days: number; reads: Reads; year: Reads; today: string };

/** The conclusion, then the chosen drawing; `year` is the 90 day read, the history to compare with. */
export function LabContent({ chart, variant, days, reads, year, today }: ContentProps) {
  const { spacing } = useTheme();
  const stacks = (data: Reads['weekly']) => fillWeeks(weeklyStacks(data.data), today);
  const history = stacks(year.weekly);

  let insights: Insights | null = null;
  let drawing = null;
  if (chart === 'rhythm') {
    const series = days < 90 ? tail(year.load.data, days) : reads.load.data;
    insights = loadInsights(series, history, today);
    const last = latestLoad(series);
    if (last) {
      const View_ = RHYTHM[variant].view;
      drawing = <View_ key={days} series={series} days={days} outdated={isOutdated(last.date, today)} />;
    }
  } else if (chart === 'zones') {
    const rows = intensityRows(reads.intensity.distribution);
    const all = intensityRows(year.intensity.distribution);
    insights = intensityInsights(rows, all, days);
    if (rows.length > 0) {
      const View_ = ZONES[variant].view;
      drawing = <View_ key={days} rows={rows} earlier={days < 90 ? earlierRows(all, rows) : null} days={days} />;
    }
  } else {
    const weeks = markWeeks(stacks(reads.weekly), days, today);
    const past = markWeeks(history, 90, today);
    if (weeks.length > 0) {
      insights = weeklyInsights(past);
      const View_ = WEEKS[variant].view;
      drawing = <View_ key={days} weeks={weeks} usual={weeklyHabit(past)?.usual ?? null} today={today} />;
    }
  }

  if (drawing === null) return <Body>{EMPTY_TEXT}</Body>;
  return (
    <View style={{ gap: spacing.lg }}>
      {insights ? <InsightCard insights={insights} /> : null}
      {drawing}
      {chart === 'zones' ? (
        <Body muted>
          A classificação usa a frequência cardíaca média do relógio. Ela conta sessões, não o tempo em cada zona, e não mede o peso levantado na musculação.
        </Body>
      ) : null}
    </View>
  );
}

/** The student's own reads, with their loading, error and stored copy states. */
function MyData({ chart, variant, days }: { chart: Chart; variant: Variant; days: number }) {
  const reads = useTrainingReads(days);
  const year = useTrainingReads(90);
  const pick = (source: typeof reads) =>
    chart === 'rhythm' ? source.load : chart === 'zones' ? source.intensity : source.weekly;
  const used = [pick(reads), pick(year), year.weekly];
  const retry = () => void Promise.allSettled(used.map((query) => query.refetch()));

  if (used.some((query) => query.isError && !query.data)) {
    return (
      <>
        <Body>Não foi possível carregar este gráfico.</Body>
        <Button label="Tentar de novo" onPress={retry} />
      </>
    );
  }
  if (used.some((query) => !query.data)) return <ActivityIndicator accessibilityLabel="Carregando" />;

  const copies = used.flatMap((query) => (query.data?.source === 'cache' ? [query.data.fetchedAt] : []));
  const stale = copies.length > 0 ? Math.min(...copies) : null;
  const empty: Reads = { load: { data: [] }, intensity: { distribution: [] }, weekly: { data: [] } };
  const data = (source: typeof reads): Reads => ({
    load: source.load.data?.data ?? empty.load,
    intensity: source.intensity.data?.data ?? empty.intensity,
    weekly: source.weekly.data?.data ?? empty.weekly,
  });
  return (
    <>
      {stale !== null ? <StaleLabel key={stale} fetchedAt={stale} onRetry={retry} /> : null}
      {/* A stored copy knows nothing about the days after it was read. */}
      <LabContent chart={chart} variant={variant} days={days} reads={data(reads)} year={data(year)} today={localIsoDate(stale === null ? new Date() : new Date(stale))} />
    </>
  );
}

export function LabScreen() {
  const { colors, spacing, radius } = useTheme();
  const [chart, setChart] = useState<Chart>('rhythm');
  const [variant, setVariant] = useState<Variant>('a');
  const [days, setDays] = useState<number>(30);
  const [source, setSource] = useState<ScenarioId | 'mine'>('regular');
  const choice = chart === 'rhythm' ? RHYTHM : chart === 'zones' ? ZONES : WEEKS;

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <StackHeader title="Laboratório de design" parent="/evolucao" />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <SegmentedControl grid options={[{ id: 'mine', label: 'Meus dados' }, ...SCENARIOS]} value={source} onChange={setSource} />
        <SegmentedControl options={CHARTS} value={chart} onChange={setChart} />
        <SegmentedControl options={PERIODS.map((period) => ({ id: period, label: `${period} dias` }))} value={days} onChange={setDays} />
        <SegmentedControl options={VARIANTS} value={variant} onChange={setVariant} />
        <Strong>{`${variant.toUpperCase()}. ${choice[variant].name}`}</Strong>
        <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.md }}>
          {source === 'mine' ? (
            <MyData key={`${chart}-${variant}`} chart={chart} variant={variant} days={days} />
          ) : (
            <>
              <Body muted>{`Dados de exemplo · últimos ${days} dias`}</Body>
              <LabContent
                key={`${source}-${chart}-${variant}`}
                chart={chart}
                variant={variant}
                days={days}
                reads={example(source, days)}
                year={example(source, 90)}
                today={EXAMPLE_TODAY}
              />
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
