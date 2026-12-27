import type { UseQueryResult } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  CirclePause,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { BarList } from '@/components/charts/bar-list';
import { LineChart } from '@/components/charts/line-chart';
import { StackedBars } from '@/components/charts/stacked-bars';
import { Button } from '@/components/ui/button';
import { HowToRead } from '@/components/ui/how-to-read';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { TextAction } from '@/components/ui/text-action';
import { StaleLabel } from '@/features/diary/components/stale-label';
import {
  downsample,
  fillWeeks,
  intensityRows,
  intensitySummary,
  isOutdated,
  latestLoad,
  loadSummary,
  weekDetail,
  weeklyStacks,
  weeklySummary,
  type WeekStack,
} from '@/features/evolution/domain/charts';
import {
  LOAD_HELP,
  noRecentCopy,
  ratioText,
  statusCopy,
  WEEK_HELP,
  ZONE_HELP,
  zoneTitle,
  type StatusIcon,
} from '@/features/evolution/domain/copy';
import { formatDate, formatNumber } from '@/features/evolution/domain/format';
import { PERIODS, type TrainingReads } from '@/features/evolution/queries';
import { localIsoDate } from '@/features/training/domain/dates';
import type { Sourced } from '@/features/training/queries';
import type { LoadStatus } from '@/services/endpoints/charts';
import type { ThemeColors } from '@/theme/tokens';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export const EMPTY_TEXT =
  'Sem atividades de dispositivo neste período. Conecte ou sincronize seu relógio para ver seu esforço.';
export const ADVICE_TEXT = 'Orientação geral: fale com seu treinador.';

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

/** The Esforço view: the situation and load chart first, then period, intensity and weekly load (EVO-02..07, UXS-27). */
export function TrainingView({ days, onChangeDays, reads }: TrainingViewProps) {
  const { spacing } = useTheme();
  const load = useShown(reads.load, days);
  const intensity = useShown(reads.intensity, days);
  const weekly = useShown(reads.weekly, days);
  // The label follows what is on screen, held content included, not only the reads of the period asked (EVO-18).
  const copies = [load, intensity, weekly].flatMap((shown) =>
    shown?.read.source === 'cache' ? [shown.read.fetchedAt] : [],
  );
  const stale = copies.length > 0 ? Math.min(...copies) : null;
  const reload = () =>
    void Promise.allSettled(
      [reads.load, reads.intensity, reads.weekly].map((read) => read.refetch()),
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
          const last = latestLoad(data.data);
          if (last === null) return null;
          const sorted = downsample(
            [...data.data].sort((a, b) => a.date.localeCompare(b.date)),
          );
          return {
            node: (
              <View style={{ gap: spacing.md }}>
                <StatusBlock
                  status={last.acwr === null ? 'unknown' : last.status}
                  date={last.date}
                  ratio={last.acwr}
                />
                <LineChart
                  series={[
                    {
                      name: 'Últimos 7 dias',
                      color: 'link',
                      points: sorted.map((p) => ({
                        x: p.date,
                        y: p.carga_aguda,
                      })),
                    },
                    {
                      name: 'Média de 4 semanas',
                      color: 'primaryAccent',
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
                <HowToRead
                  text={LOAD_HELP}
                  subject="esforço dos seus treinos"
                />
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
            const sessions = (count: number) =>
              `${formatNumber(count, 0)} ${count === 1 ? 'sessão' : 'sessões'}`;
            return {
              summary: intensitySummary(rows, period),
              node: (
                <View style={{ gap: spacing.md }}>
                  <BarList
                    rows={rows.map((row) => ({
                      key: String(row.zone),
                      label: zoneTitle(row.zone),
                      value: row.value,
                      color: zoneColor(row.zone),
                      accessibilityLabel: `${zoneTitle(row.zone)}: ${sessions(row.value)}`,
                    }))}
                    formatValue={sessions}
                  />
                  <HowToRead
                    text={ZONE_HELP}
                    subject="zonas de esforço do coração"
                  />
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
            // A stored copy knows nothing about the days after it was read.
            const until = new Date(
              weekly?.read.source === 'cache'
                ? weekly.read.fetchedAt
                : Date.now(),
            );
            const stacks = fillWeeks(
              weeklyStacks(data.data),
              localIsoDate(until),
            );
            if (stacks.length === 0) return null;
            return {
              summary: weeklySummary(stacks, period),
              node: (
                <View style={{ gap: spacing.md }}>
                  {/* Keyed by period: a new period, or going back to one, starts on its most recent week. */}
                  <WeeklyContent key={period} stacks={stacks} />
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

const STATUS_ICONS: Record<StatusIcon, LucideIcon> = {
  check: CircleCheck,
  down: TrendingDown,
  up: TrendingUp,
  alert: TriangleAlert,
  help: CircleHelp,
  pause: CirclePause,
};

type StatusBlockProps = {
  status: LoadStatus;
  date: string;
  ratio: number | null;
};

/**
 * The status of the last day of the series: icon, title, sentence, date and ratio, never only a color. After more
 * than a week without records the server status is left out for a neutral "Sem treinos recentes" (ECL-02).
 */
function StatusBlock({ status, date, ratio }: StatusBlockProps) {
  const { colors, spacing, typography } = useTheme();
  const outdated = isOutdated(date, localIsoDate(new Date()));
  const { title, message, icon, color } = outdated
    ? noRecentCopy(date)
    : statusCopy(status);
  const Icon = STATUS_ICONS[icon];
  const ratioLine = outdated ? null : ratioText(ratio);
  return (
    <View
      style={[
        styles.status,
        {
          borderLeftColor: colors[color],
          paddingLeft: spacing.md,
          gap: spacing.xs,
        },
      ]}
    >
      <View style={[styles.statusRow, { gap: spacing.sm }]}>
        <Icon size={20} color={colors[color]} />
        <Text
          style={[
            typography.body,
            styles.strong,
            styles.fill,
            { color: colors.text },
          ]}
        >
          {title}
        </Text>
      </View>
      {outdated ? null : (
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {`até o seu último treino, em ${formatDate(date)}`}
        </Text>
      )}
      <Text style={[typography.body, { color: colors.text }]}>{message}</Text>
      {ratioLine ? (
        <Text style={[typography.body, { color: colors.text }]}>
          {ratioLine}
        </Text>
      ) : null}
      {outdated || status === 'high' ? null : (
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {ADVICE_TEXT}
        </Text>
      )}
    </View>
  );
}

/** The weekly chart with its week card (ECL-05, ECL-06); a picked week that no longer exists falls back to the latest. */
function WeeklyContent({ stacks }: { stacks: WeekStack[] }) {
  const { colors, spacing, radius, typography } = useTheme();
  const [picked, setPicked] = useState<string | null>(null);
  const found = stacks.findIndex((stack) => stack.date === picked);
  const index = found >= 0 ? found : stacks.length - 1;
  const today = localIsoDate(new Date());
  const details = stacks.map((stack) => weekDetail(stack, today));
  const detail = details[index];
  const select = (next: number) => setPicked(stacks[next].date);

  return (
    <View style={{ gap: spacing.md }}>
      <StackedBars
        columns={stacks.map((stack, i) => ({
          key: stack.date,
          label: formatDate(stack.date),
          total: stack.total,
          accessibilityLabel: details[i].accessibilityLabel,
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
        selectedIndex={index}
        onSelect={select}
      />
      <View
        accessibilityLiveRegion="polite"
        style={{
          backgroundColor: colors.surfaceMuted,
          borderRadius: radius.md,
          padding: spacing.md,
          gap: spacing.sm,
        }}
      >
        <View style={[styles.statusRow, { gap: spacing.xs }]}>
          <WeekStep
            label="Semana anterior"
            disabled={index === 0}
            onPress={() => select(index - 1)}
            Icon={ChevronLeft}
          />
          <View style={styles.fill}>
            <Text
              accessibilityRole="header"
              style={[typography.body, styles.strong, { color: colors.text }]}
            >
              {detail.heading}
            </Text>
            {detail.inProgress ? (
              // Full text color: the muted one is below 4.5:1 on the muted card (WCAG 1.4.3).
              <Text style={[typography.caption, { color: colors.text }]}>
                (semana em andamento)
              </Text>
            ) : null}
          </View>
          <WeekStep
            label="Próxima semana"
            disabled={index === stacks.length - 1}
            onPress={() => select(index + 1)}
            Icon={ChevronRight}
          />
        </View>
        {detail.rows.length === 0 ? (
          <Text style={[typography.body, { color: colors.text }]}>
            Nenhum treino com frequência cardíaca nesta semana.
          </Text>
        ) : null}
        {detail.rows.map((row) => (
          <View key={row.zone} style={[styles.statusRow, { gap: spacing.sm }]}>
            <View
              style={[
                styles.dot,
                { backgroundColor: colors[zoneColor(row.zone)] },
              ]}
            />
            <Text
              style={[typography.body, styles.fill, { color: colors.text }]}
            >
              {row.text}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Previous or next week: a 44 pt button, since the bars of 14 weeks are narrower than a finger. */
function WeekStep({
  label,
  disabled,
  onPress,
  Icon,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  Icon: LucideIcon;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.step, { opacity: disabled ? 0.4 : 1 }]}
    >
      <Icon size={22} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  strong: { fontFamily: fonts.textSemibold },
  fill: { flex: 1 },
  status: { borderLeftWidth: 4 },
  statusRow: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6 },
  step: {
    width: minTouch,
    height: minTouch,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
