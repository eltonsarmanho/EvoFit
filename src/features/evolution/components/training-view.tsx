import type { UseQueryResult } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { HowToRead } from '@/components/ui/how-to-read';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { TextAction } from '@/components/ui/text-action';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { InsightCard } from '@/features/evolution/components/insight-card';
import { IntensityChart } from '@/features/evolution/components/intensity-chart';
import { RhythmChart } from '@/features/evolution/components/rhythm-chart';
import { WeeksChart } from '@/features/evolution/components/weeks-chart';
import {
  fillWeeks,
  intensityRows,
  intensitySummary,
  isOutdated,
  latestLoad,
  weeklyStacks,
  weeklySummary,
} from '@/features/evolution/domain/charts';
import { LOAD_HELP, ratioText, WEEK_HELP, ZONE_HELP } from '@/features/evolution/domain/copy';
import { formatDate } from '@/features/evolution/domain/format';
import {
  intensityInsights,
  loadInsights,
  markWeeks,
  tail,
  weeklyHabit,
  weeklyInsights,
} from '@/features/evolution/domain/insights';
import { PERIODS, useTrainingReads, type TrainingReads } from '@/features/evolution/queries';
import { localIsoDate } from '@/features/training/domain/dates';
import type { Sourced } from '@/features/training/queries';
import type { LoadSeries, WeeklyLoad } from '@/services/endpoints/charts';
import { useTheme } from '@/theme/use-theme';

export const EMPTY_TEXT =
  'Sem atividades de dispositivo neste período. Conecte ou sincronize seu relógio para ver seu esforço.';
export const ADVICE_TEXT = 'Orientação geral: fale com seu treinador.';
const ZONE_NOTE =
  'A classificação usa a frequência cardíaca média do relógio. Ela conta sessões, não o tempo em cada zona, e não mede o peso levantado na musculação.';
const PAUSED_TEXT = 'O ritmo volta a ser mostrado quando você treinar de novo.';
/** The history every chart compares with, whatever the period on screen (EVI-22). */
const HISTORY_DAYS = 90;

/** A read, stored or kept in memory, knows nothing about the days after it was made. */
const readDay = (read: Sourced<unknown>) => localIsoDate(new Date(read.fetchedAt));

const weeksOf = (read: Sourced<WeeklyLoad>) => fillWeeks(weeklyStacks(read.data.data), readDay(read));

/**
 * A 90 day read only counts when it comes from the same source (server or stored copy) and the same day as the read of
 * the period. Anything else would compare two different windows, or show an old status over a newer one (EVI-22).
 */
function matching<T>(history: Sourced<T> | undefined, period: Sourced<unknown> | undefined): Sourced<T> | undefined {
  return history && period && history.source === period.source && readDay(history) === readDay(period) ? history : undefined;
}

/**
 * The server only reads back as far as the period asked, so the start of a short series comes out wrong. The 90 day
 * series is the source unless it is missing or ends before the one of the period (EVI-17, EVI-22).
 */
function rhythmSource(period: LoadSeries, year: LoadSeries | undefined): LoadSeries {
  const newest = latestLoad(period.data)!.date;
  return year && (latestLoad(year.data)?.date ?? '') >= newest ? year : period;
}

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
  /** One plain sentence under the title saying what the chart shows (ECL-01, ECL-04, ECL-05). */
  subtitle: string;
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
  /** Shown under the empty text. */
  emptyAction?: ReactNode;
};

/** One chart in its four states, independent of the others, with the period of what it draws (EVO-05, EVO-06). */
function Block<T>({
  title,
  subtitle,
  query,
  shown,
  render,
  emptyAction,
}: BlockProps<T>) {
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
          <>
            <Text style={[typography.body, { color: colors.textMuted }]}>
              {EMPTY_TEXT}
            </Text>
            {emptyAction}
          </>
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
        <Button label="Tentar de novo" onPress={() => void query.refetch()} hint={`Recarrega ${title}`} />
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
      <Text style={[typography.body, { color: colors.textMuted }]}>
        {subtitle}
      </Text>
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

/** The Esforço view: the situation and load chart first, then period, intensity and weekly load (EVI-20, UXS-27). */
export function TrainingView({ days, onChangeDays, reads }: TrainingViewProps) {
  const { colors, spacing, typography } = useTheme();
  const load = useShown(reads.load, days);
  const intensity = useShown(reads.intensity, days);
  const weekly = useShown(reads.weekly, days);
  const year = useTrainingReads(HISTORY_DAYS);
  const yearLoad = matching(year.load.data, load?.read);
  const yearIntensity = matching(year.intensity.data, intensity?.read);
  const yearWeekly = matching(year.weekly.data, weekly?.read);
  // The first block only asks the history of weeks whether the record of the student is still short.
  const yearRecord = matching(year.weekly.data, load?.read);
  // The history stays mounted while periods change, so a period read on a later day asks for it again (EVI-22).
  const behind =
    load !== null &&
    [year.load, year.intensity, year.weekly].some((read) => read.data && readDay(read.data) < readDay(load.read));
  const { refetch: rereadLoad } = year.load;
  const { refetch: rereadIntensity } = year.intensity;
  const { refetch: rereadWeekly } = year.weekly;
  useEffect(() => {
    if (behind) void Promise.allSettled([rereadLoad(), rereadIntensity(), rereadWeekly()]);
  }, [behind, rereadLoad, rereadIntensity, rereadWeekly]);
  // The label follows what is on screen, held content and the history in use included (EVO-18).
  const copies = [load?.read, intensity?.read, weekly?.read, yearLoad, yearIntensity, yearWeekly, yearRecord].flatMap(
    (read) => (read?.source === 'cache' ? [read.fetchedAt] : []),
  );
  const stale = copies.length > 0 ? Math.min(...copies) : null;
  const reload = () =>
    void Promise.allSettled(
      [reads.load, reads.intensity, reads.weekly, year.load, year.intensity, year.weekly].map((read) => read.refetch()),
    );

  // The situation and its chart answer "how am I doing". The rest is one tap away (WUI-13).
  const [more, setMore] = useState(false);
  return (
    <View style={{ gap: spacing.lg }}>
      {/* The period rules every chart of the view, so it comes first (WUI-11). */}
      <SegmentedControl
        options={PERIODS.map((period) => ({ id: period, label: `${period} dias` }))}
        value={days}
        onChange={onChangeDays}
      />
      {stale !== null ? (
        <StaleLabel key={stale} fetchedAt={stale} onRetry={reload} />
      ) : null}
      <Block
        title="Esforço dos seus treinos"
        subtitle="Compara os últimos 7 dias com a sua média das últimas 4 semanas."
        query={reads.load}
        shown={load}
        // One way in for the whole view: the activities of the three charts come from the watch.
        emptyAction={
          <Button
            label="Relógio Garmin"
            onPress={() => router.push('/relogio')}
          />
        }
        render={(data, period) => {
          if (latestLoad(data.data) === null) return null;
          // Waits for the history only online and before it ever failed: a stored period, or a chart already drawn
          // without it, is never replaced by a spinner (EVI-22).
          const firstRead = year.load.isPending && year.load.failureCount === 0 && year.load.errorUpdateCount === 0;
          if (period < HISTORY_DAYS && firstRead && load!.read.source === 'network') {
            return {
              node: <ActivityIndicator accessibilityLabel="Carregando Esforço dos seus treinos" color={colors.primary} />,
            };
          }
          const source = rhythmSource(data, yearLoad?.data);
          const series = tail(source.data, period);
          const last = latestLoad(series)!;
          const today = localIsoDate(new Date());
          const outdated = isOutdated(last.date, today);
          const ratio = ratioText(last.acwr);
          return {
            node: (
              <View style={{ gap: spacing.md }}>
                {/* The trend looks 7 days back, so it reads the whole source, not only the days drawn. */}
                <InsightCard insights={loadInsights(source.data, yearRecord ? weeksOf(yearRecord) : [], today)!} />
                <View style={{ gap: spacing.xs }}>
                  {outdated ? (
                    <Text style={[typography.body, { color: colors.text }]}>{PAUSED_TEXT}</Text>
                  ) : (
                    <>
                      {ratio ? <Text style={[typography.body, { color: colors.text }]}>{ratio}</Text> : null}
                      <Text style={[typography.caption, { color: colors.textMuted }]}>
                        {`até o seu último treino, em ${formatDate(last.date)}`}
                      </Text>
                    </>
                  )}
                </View>
                <RhythmChart series={series} days={period} />
                {outdated || last.status === 'high' ? null : (
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{ADVICE_TEXT}</Text>
                )}
                <HowToRead text={LOAD_HELP} subject="esforço dos seus treinos" />
              </View>
            ),
          };
        }}
      />
      {more ? (
        <>
        <Block
          title="Intensidade"
          subtitle="Quantas sessões em cada nível de esforço do coração."
          query={reads.intensity}
          shown={intensity}
          render={(data, period) => {
            const rows = intensityRows(data.distribution);
            if (rows.length === 0) return null;
            const all = yearIntensity ? intensityRows(yearIntensity.data.distribution) : null;
            return {
              summary: intensitySummary(rows, period),
              node: (
                <View style={{ gap: spacing.md }}>
                  <InsightCard insights={intensityInsights(rows, all, period)!} />
                  <IntensityChart rows={rows} />
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{ZONE_NOTE}</Text>
                  <HowToRead text={ZONE_HELP} subject="zonas de esforço do coração" />
                </View>
              ),
            };
          }}
        />
        <Block
          title="Esforço por semana"
          subtitle="Pontos de esforço de cada semana, divididos por nível de esforço do coração."
          query={reads.weekly}
          shown={weekly}
          render={(data, period) => {
            const until = readDay(weekly!.read);
            const stacks = fillWeeks(weeklyStacks(data.data), until);
            if (stacks.length === 0) return null;
            const past = yearWeekly ? markWeeks(weeksOf(yearWeekly), HISTORY_DAYS, readDay(yearWeekly)) : [];
            const weeks = markWeeks(stacks, period, until);
            return {
              summary: weeklySummary(weeks, period),
              node: (
                <View style={{ gap: spacing.md }}>
                  {past.length > 0 ? <InsightCard insights={weeklyInsights(past)} /> : null}
                  {/* Keyed by period: a new period, or going back to one, starts on its most recent week. */}
                  <WeeksChart
                    key={period}
                    weeks={weeks}
                    usual={weeklyHabit(past)?.usual ?? null}
                    today={localIsoDate(new Date())}
                  />
                  <HowToRead text={WEEK_HELP} subject="esforço por semana" />
                </View>
              ),
            };
          }}
        />
          <TextAction role="button" label="Mostrar menos" onPress={() => setMore(false)} />
        </>
      ) : (
        <Button label="Ver intensidade e semanas" variant="secondary" onPress={() => setMore(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
});
