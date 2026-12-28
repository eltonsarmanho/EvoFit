/** TEMPORARY design lab (evolution-insights): three ways to show recent effort against the usual one. */
import { CircleCheck } from 'lucide-react-native';
import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';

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

/** The two shades: warm for above the usual, cool for below it. Softer in the dark theme so the lines stay readable. */
export const SHADE = { above: 'zone4', below: 'zone1', opacity: { light: 0.45, dark: 0.25 } } as const;

/** Height of the plot itself, without the texts above and below it. */
const PLOT = 150;

/** The days on which the server status changed, newest first. */
export function statusChanges(sorted: LoadPoint[]): LoadPoint[] {
  return sorted.filter((point, index) => index > 0 && point.status !== sorted[index - 1].status).reverse();
}

/**
 * C: the recent effort (solid) over the usual one (dashed), with no touch (EVI-18). The gap between them is shaded,
 * below the solid line when it is the higher one and above it otherwise (EVI-19). A vertical line and a slanted date
 * mark every few days, counted back from the newest one so that it is always dated.
 */
export function RhythmLine({ series, days }: RhythmProps) {
  const { scheme, colors, spacing, typography } = useTheme();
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
  const text = { fontSize: size, fontFamily: fonts.textSemibold, fill: colors.text };
  // Both lines with a point where they cross, so each shaded area ends exactly there.
  const both = sorted.flatMap((p, i) => {
    const here = { x: x(p), recent: p.carga_aguda, usual: p.carga_cronica };
    const q = sorted[i - 1];
    if (!q) return [here];
    const before = q.carga_aguda - q.carga_cronica;
    const after = p.carga_aguda - p.carga_cronica;
    if (before * after >= 0) return [here];
    const part = before / (before - after);
    const value = q.carga_cronica + part * (p.carga_cronica - q.carga_cronica);
    return [{ x: x(q) + part * (here.x - x(q)), recent: value, usual: value }, here];
  });
  type Both = (typeof both)[number];
  const area = (upper: (p: Both) => number, lower: (p: Both) => number) =>
    [...both.map((p) => `${p.x},${y(upper(p))}`), ...[...both].reverse().map((p) => `${p.x},${y(lower(p))}`)].join(' ');
  const opacity = SHADE.opacity[scheme === 'dark' ? 'dark' : 'light'];
  const above = { fill: colors[SHADE.above], opacity };
  const below = { fill: colors[SHADE.below], opacity };
  const legend = [
    { key: 'recent', text: 'Linha cheia: últimos 7 dias.', mark: <Line x1={0} x2={24} y1={8} y2={8} stroke={colors.link} strokeWidth={3} /> },
    { key: 'usual', text: 'Linha tracejada: seu habitual (4 semanas).', mark: <Line x1={0} x2={24} y1={8} y2={8} stroke={colors.textMuted} strokeWidth={2} strokeDasharray="6 4" /> },
    { key: 'above', text: 'Sombra abaixo da linha cheia: dias acima do seu habitual.', mark: <Rect width={24} height={16} {...above} /> },
    { key: 'below', text: 'Sombra acima da linha cheia: dias abaixo do seu habitual.', mark: <Rect width={24} height={16} {...below} /> },
  ];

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
          <Polygon testID="area-above" points={area((p) => Math.max(p.recent, p.usual), (p) => p.usual)} {...above} />
          <Polygon testID="area-below" points={area((p) => p.usual, (p) => Math.min(p.recent, p.usual))} {...below} />
          {marked.map((p) => (
            <Line key={p.date} testID="date-line" x1={x(p)} x2={x(p)} y1={top} y2={base} stroke={colors.borderStrong} strokeWidth={1} />
          ))}
          <Polyline testID="usual-line" points={points((p) => p.carga_cronica)} fill="none" stroke={colors.textMuted} strokeWidth={2} strokeDasharray="6 4" />
          <Polyline testID="recent-line" points={points((p) => p.carga_aguda)} fill="none" stroke={colors.link} strokeWidth={2.5} />
          {marked.map((p) => (
            <Circle key={p.date} cx={x(p)} cy={y(p.carga_aguda)} r={3} fill={colors.link} />
          ))}
          <Line testID="axis-y" x1={left} x2={left} y1={top} y2={base} stroke={colors.text} strokeWidth={2} />
          <Line testID="axis-x" x1={left} x2={width - 8} y1={base} y2={base} stroke={colors.text} strokeWidth={2} />
          {axis.ticks.map((tick) => (
            <Line key={tick} x1={left - 4} x2={left} y1={y(tick)} y2={y(tick)} stroke={colors.text} strokeWidth={2} />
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
      <View style={{ gap: spacing.xs }}>
        {legend.map((item) => (
          <View key={item.key} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Svg width={24} height={16}>
              {item.mark}
            </Svg>
            <View style={{ flex: 1 }}>
              <Body muted>{item.text}</Body>
            </View>
          </View>
        ))}
      </View>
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
