/** TEMPORARY design lab (evolution-insights): three ways to show recent effort against the usual one. */
import { CircleCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';

import { BarList } from '@/components/charts/bar-list';
import { dayNumber, integerTicks, scaleLinear } from '@/components/charts/scale';
import { downsample, latestLoad, loadSummary } from '@/features/evolution/domain/charts';
import { pointsText, ratioText } from '@/features/evolution/domain/copy';
import { formatDate, formatNumber } from '@/features/evolution/domain/format';
import type { LoadPoint, LoadStatus } from '@/services/endpoints/charts';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Body, Stepper, Strong } from './parts';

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

const HEIGHT = 180;
const LEFT = 40;
const BOTTOM = 24;
const TOP = 24;

/** The days on which the server status changed, newest first. */
export function statusChanges(sorted: LoadPoint[]): LoadPoint[] {
  return sorted.filter((point, index) => index > 0 && point.status !== sorted[index - 1].status).reverse();
}

/** C: the usual effort as an area, the recent one as a line over it, and any day one tap away. */
export function RhythmArea({ series, days }: RhythmProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const [width, setWidth] = useState(320);
  const [picked, setPicked] = useState<string | null>(null);
  const sorted = downsample([...series].sort((a, b) => a.date.localeCompare(b.date)));
  const found = sorted.findIndex((point) => point.date === picked);
  const index = found >= 0 ? found : sorted.length - 1;
  const point = sorted[index];
  const axis = integerTicks(Math.max(...sorted.flatMap((p) => [p.carga_aguda, p.carga_cronica])));
  const first = dayNumber(sorted[0].date);
  const last = dayNumber(sorted[sorted.length - 1].date);
  const x = (p: LoadPoint) => scaleLinear(dayNumber(p.date), first, last, LEFT, width - 8);
  const y = (value: number) => scaleLinear(value, 0, axis.max, HEIGHT - BOTTOM, TOP);
  const usual = sorted.map((p) => `${x(p)},${y(p.carga_cronica)}`).join(' ');
  const changes = statusChanges(sorted);
  const size = typography.caption.fontSize;

  const pickNearest = (position: number) => {
    const nearest = sorted.reduce((best, p) => (Math.abs(x(p) - position) < Math.abs(x(best) - position) ? p : best));
    setPicked(nearest.date);
  };

  return (
    <View style={{ gap: spacing.md }}>
      <Pressable
        accessible
        accessibilityRole="image"
        accessibilityLabel={loadSummary(series, days)}
        onLayout={(event: LayoutChangeEvent) => setWidth(Math.round(event.nativeEvent.layout.width) || 320)}
        onPress={(event) => pickNearest(event.nativeEvent.locationX)}
      >
        <Svg width={width} height={HEIGHT}>
          <SvgText x={0} y={size} fontSize={size} fontFamily={fonts.textMedium} fill={colors.textMuted}>
            pontos por dia
          </SvgText>
          {axis.ticks.map((tick) => (
            <SvgText key={tick} x={LEFT - 6} y={y(tick) + size / 3} fontSize={size} fontFamily={fonts.textMedium} fill={colors.textMuted} textAnchor="end">
              {formatNumber(tick, 0)}
            </SvgText>
          ))}
          <Polygon points={`${x(sorted[0])},${y(0)} ${usual} ${x(sorted[sorted.length - 1])},${y(0)}`} fill={colors.textMuted} opacity={0.18} />
          <Polyline points={usual} fill="none" stroke={colors.textMuted} strokeWidth={2} strokeDasharray="6 4" />
          <Polyline points={sorted.map((p) => `${x(p)},${y(p.carga_aguda)}`).join(' ')} fill="none" stroke={colors.link} strokeWidth={3} />
          <Line x1={x(point)} x2={x(point)} y1={TOP} y2={HEIGHT - BOTTOM} stroke={colors.borderStrong} strokeWidth={1} />
          <Circle cx={x(point)} cy={y(point.carga_aguda)} r={6} fill={colors.link} stroke={colors.surface} strokeWidth={2} />
          {changes.map((change) => (
            <Circle key={change.date} cx={x(change)} cy={HEIGHT - BOTTOM} r={4} fill={colors.text} />
          ))}
          <SvgText x={LEFT} y={HEIGHT - 6} fontSize={size} fontFamily={fonts.textMedium} fill={colors.textMuted}>
            {formatDate(sorted[0].date)}
          </SvgText>
          <SvgText x={width - 8} y={HEIGHT - 6} fontSize={size} fontFamily={fonts.textMedium} fill={colors.textMuted} textAnchor="end">
            {formatDate(sorted[sorted.length - 1].date)}
          </SvgText>
        </Svg>
      </Pressable>
      <Body muted>Linha cheia: últimos 7 dias. Área tracejada: seu habitual. Toque no gráfico para ver um dia.</Body>
      <View accessibilityLiveRegion="polite" style={{ backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs }}>
        <Stepper
          title={formatDate(point.date)}
          previous="Dia anterior"
          next="Próximo dia"
          onPrevious={index > 0 ? () => setPicked(sorted[index - 1].date) : undefined}
          onNext={index < sorted.length - 1 ? () => setPicked(sorted[index + 1].date) : undefined}
        />
        <Strong>{LEVEL[point.acwr === null ? 'unknown' : point.status]}</Strong>
        <Body>{`Últimos 7 dias: ${pointsText(point.carga_aguda)} por dia`}</Body>
        <Body>{`Habitual: ${pointsText(point.carga_cronica)} por dia`}</Body>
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
