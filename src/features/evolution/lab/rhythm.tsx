/** TEMPORARY design lab (evolution-insights): three ways to show recent effort against the usual one. */
import { CircleCheck } from 'lucide-react-native';
import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { BarList } from '@/components/charts/bar-list';
import { dayNumber, integerTicks, scaleLinear } from '@/components/charts/scale';
import { downsample, latestLoad, loadSummary } from '@/features/evolution/domain/charts';
import { pointsText, ratioText } from '@/features/evolution/domain/copy';
import { formatDate, formatNumber } from '@/features/evolution/domain/format';
import type { LoadPoint, LoadStatus } from '@/services/endpoints/charts';
import { fonts } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

import { Body, Strong } from './parts';

export type RhythmProps = {
  series: LoadPoint[];
  days: number;
  /** The last record is too old: no status and no ratio are shown as today's (EVI-07). */
  outdated: boolean;
};

/** Short names of the server status. */
const LEVEL: Record<LoadStatus, string> = {
  high: 'Muito acima do habitual',
  moderate: 'Um pouco acima do habitual',
  optimal: 'No seu habitual',
  low: 'Abaixo do habitual',
  unknown: 'Sem referência',
};

/** A: the two values of the last day, side by side. */
export function RhythmBars({ series, outdated }: RhythmProps) {
  const { spacing } = useTheme();
  const last = latestLoad(series)!;
  const ratio = outdated ? null : ratioText(last.acwr);
  return (
    <View style={{ gap: spacing.md }}>
      <BarList
        rows={[
          { key: 'recent', label: 'Últimos 7 dias', value: last.carga_aguda, color: 'link' },
          { key: 'usual', label: 'Seu habitual (4 semanas)', value: last.carga_cronica, color: 'textMuted' },
        ]}
        formatValue={(value) => `${pointsText(value)} por dia`}
      />
      {ratio ? <Strong>{ratio}</Strong> : null}
      <Body muted>{`Valores até o seu último treino, em ${formatDate(last.date)}.`}</Body>
    </View>
  );
}

/** B: where the server status sits among the four possible ones. No positions, so no limit is redrawn. */
export function RhythmScale({ series, outdated }: RhythmProps) {
  const { colors, spacing, radius } = useTheme();
  const last = latestLoad(series)!;
  const status = outdated || last.acwr === null ? 'unknown' : last.status;
  const ratio = ratioText(last.acwr);
  return (
    <View style={{ gap: spacing.sm }}>
      {(['high', 'moderate', 'optimal', 'low'] as const).map((level) => {
        const here = level === status;
        return (
          <View
            key={level}
            accessible
            accessibilityLabel={here ? `${LEVEL[level]}: você está aqui` : LEVEL[level]}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              padding: here ? spacing.lg : spacing.sm,
              borderRadius: radius.md,
              borderWidth: here ? 2 : 1,
              borderColor: here ? colors.text : colors.border,
              backgroundColor: here ? colors.surfaceMuted : undefined,
            }}
          >
            {here ? <CircleCheck size={20} color={colors.link} /> : null}
            <View style={{ flex: 1 }}>
              {here ? <Strong>{LEVEL[level]}</Strong> : <Body>{LEVEL[level]}</Body>}
              {here ? <Body>{ratio ? `Você está aqui: ${ratio}` : 'Você está aqui'}</Body> : null}
            </View>
          </View>
        );
      })}
      <Body muted>
        {outdated
          ? `O ritmo volta a ser mostrado quando você treinar de novo. Último treino em ${formatDate(last.date)}.`
          : `Situação até o seu último treino, em ${formatDate(last.date)}.`}
      </Body>
    </View>
  );
}

/** Height of the plot itself, without the texts above and below it. */
const PLOT = 150;

/** The days on which the server status changed, newest first. */
export function statusChanges(sorted: LoadPoint[]): LoadPoint[] {
  return sorted.filter((point, index) => index > 0 && point.status !== sorted[index - 1].status).reverse();
}

/**
 * C: the recent effort (solid) over the usual one (dashed), with no touch (EVI-18). A vertical line and a slanted
 * date mark every few days, counted back from the newest one so that it is always dated.
 */
export function RhythmLine({ series, days }: RhythmProps) {
  const { colors, spacing, typography } = useTheme();
  const [width, setWidth] = useState(320);
  const size = typography.caption.fontSize * Math.min(1.5, Math.max(1, useFontScale()));
  const sorted = downsample([...series].sort((a, b) => a.date.localeCompare(b.date)));
  const axis = integerTicks(Math.max(...sorted.flatMap((p) => [p.carga_aguda, p.carga_cronica])));
  const first = dayNumber(sorted[0].date);
  const last = dayNumber(sorted[sorted.length - 1].date);
  const left = size * 3.4;
  const top = size * 2;
  const base = top + PLOT;
  const height = base + size * 3.6;
  const x = (p: LoadPoint) => scaleLinear(dayNumber(p.date), first, last, left, width - 8);
  const y = (value: number) => scaleLinear(value, 0, axis.max, base, top);
  const points = (value: (p: LoadPoint) => number) => sorted.map((p) => `${x(p)},${y(value(p))}`).join(' ');
  const marked = [...sorted].reverse().reduce<LoadPoint[]>(
    (kept, p) => (kept.length === 0 || x(kept[kept.length - 1]) - x(p) >= size * 2.5 ? [...kept, p] : kept),
    [],
  );
  const changes = statusChanges(sorted);
  const text = { fontSize: size, fontFamily: fonts.textMedium, fill: colors.textMuted };

  return (
    <View style={{ gap: spacing.md }}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={loadSummary(series, days)}
        onLayout={(event: LayoutChangeEvent) => setWidth(Math.round(event.nativeEvent.layout.width) || 320)}
      >
        <Svg width={width} height={height}>
          <SvgText x={0} y={size} {...text}>
            pontos por dia
          </SvgText>
          {axis.ticks.map((tick) => (
            <SvgText key={tick} x={left - 6} y={y(tick) + size / 3} textAnchor="end" {...text}>
              {formatNumber(tick, 0)}
            </SvgText>
          ))}
          <Line x1={left} x2={width - 8} y1={base} y2={base} stroke={colors.border} strokeWidth={1} />
          {marked.map((p) => (
            <Line key={p.date} testID="date-line" x1={x(p)} x2={x(p)} y1={top} y2={base} stroke={colors.borderStrong} strokeWidth={1} />
          ))}
          <Polyline testID="usual-line" points={points((p) => p.carga_cronica)} fill="none" stroke={colors.textMuted} strokeWidth={2} strokeDasharray="6 4" />
          <Polyline testID="recent-line" points={points((p) => p.carga_aguda)} fill="none" stroke={colors.link} strokeWidth={3} />
          {marked.map((p) => (
            <Circle key={p.date} cx={x(p)} cy={y(p.carga_aguda)} r={4} fill={colors.link} />
          ))}
          {changes.map((change) => (
            <Circle key={change.date} cx={x(change)} cy={base} r={4} fill={colors.text} />
          ))}
          {marked.map((p) => (
            <SvgText
              key={p.date}
              testID="date-label"
              x={x(p)}
              y={base + size + 6}
              transform={`rotate(-45, ${x(p)}, ${base + size + 6})`}
              textAnchor="end"
              {...text}
            >
              {formatDate(p.date).slice(0, 5)}
            </SvgText>
          ))}
        </Svg>
      </View>
      <Body muted>Linha cheia: últimos 7 dias. Linha tracejada: seu habitual (4 semanas).</Body>
      {changes.length > 0 ? (
        <View style={{ gap: spacing.xs }}>
          <Strong>Mudanças no período (pontos na base)</Strong>
          {changes.slice(0, 3).map((change) => (
            <Body key={change.date}>{`${formatDate(change.date)}: ${LEVEL[change.status].toLowerCase()}`}</Body>
          ))}
        </View>
      ) : null}
    </View>
  );
}
