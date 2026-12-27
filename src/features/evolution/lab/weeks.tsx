/** TEMPORARY design lab (evolution-insights): three ways to show effort per week. */
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { integerTicks } from '@/components/charts/scale';
import { weekDetail, weekRange } from '@/features/evolution/domain/charts';
import { effortText, pointsNumber, pointsText, zoneName } from '@/features/evolution/domain/copy';
import { formatDate } from '@/features/evolution/domain/format';
import { extremes, PARTIAL_LABEL, type Week } from '@/features/evolution/domain/insights';
import { minTouch, type ThemeColors } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

import { Body, Stepper, Strong } from './parts';

export type WeeksProps = {
  weeks: Week[];
  /** Mean of the complete weeks of the last 90 days before the latest one; `null` while the history is short. */
  usual: number | null;
  today: string;
};

const zoneToken = (zone: number) => `zone${zone}` as keyof ThemeColors;
const AREA = 140;
/** Grows with the system font, so the marks are never cut. */
const AXIS = 40;

/** Everything that sets a week apart, written (never a color only). */
function tags(week: Week, ext: ReturnType<typeof extremes>): string[] {
  return [
    ...(week.partial ? [PARTIAL_LABEL[week.partial]] : []),
    ...(ext?.high === week.date ? ['maior esforço'] : []),
    ...(ext?.low === week.date ? ['menor esforço'] : []),
  ];
}

const label = (week: Week, list: string[]) =>
  [`Semana de ${formatDate(week.date)}: ${effortText(week.total)}`, ...list].join(', ');

function Zones({ week, today }: { week: Week; today: string }) {
  const { colors, spacing } = useTheme();
  const rows = weekDetail(week, today).rows;
  if (rows.length === 0) return <Body>Nenhum treino com frequência cardíaca nesta semana.</Body>;
  return (
    <View style={{ gap: spacing.xs }}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', height: 12, gap: 2 }}>
        {week.segments.map(({ zone, value: points }) => (
          <View key={zone} style={{ flex: points, backgroundColor: colors[zoneToken(zone)] }} />
        ))}
      </View>
      {week.segments.map((segment) => (
        <View key={segment.zone} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors[zoneToken(segment.zone)] }} />
          <Body>{`${zoneName(segment.zone)}: ${pointsText(segment.value)}`}</Body>
        </View>
      ))}
    </View>
  );
}

/** Columns over a shared axis; an incomplete week is dashed, the usual effort is a dashed line. */
function Columns({ weeks, usual, today, stacked }: WeeksProps & { stacked: boolean }) {
  const { colors, spacing, radius, typography } = useTheme();
  const [picked, setPicked] = useState<string | null>(null);
  const found = weeks.findIndex((week) => week.date === picked);
  const index = found >= 0 ? found : weeks.length - 1;
  const week = weeks[index];
  const ext = extremes(weeks);
  const axis = integerTicks(Math.max(usual ?? 0, ...weeks.map((w) => w.total)));
  const height = (value: number) => (value / axis.max) * AREA;
  const marks = tags(week, ext);
  const axisWidth = AXIS * Math.max(1, useFontScale());

  return (
    <View style={{ gap: spacing.md }}>
      <Body muted>pontos de esforço</Body>
      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: axisWidth, height: AREA }}>
          {axis.ticks.map((tick) => (
            <Text key={tick} style={[typography.caption, { color: colors.textMuted, position: 'absolute', right: 0, top: AREA - height(tick) - 8 }]}>
              {pointsNumber(tick)}
            </Text>
          ))}
        </View>
        <View style={{ flex: 1, height: AREA }}>
          {axis.ticks.map((tick) => (
            <View key={tick} style={{ position: 'absolute', left: 0, right: 0, bottom: height(tick), height: 1, backgroundColor: colors.border }} />
          ))}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: AREA, gap: weeks.length > 8 ? 2 : spacing.sm }}>
            {weeks.map((item) => (
              <Pressable
                key={item.date}
                accessibilityRole="button"
                accessibilityLabel={label(item, tags(item, ext))}
                accessibilityState={{ selected: item.date === week.date }}
                onPress={() => setPicked(item.date)}
                style={{ flex: 1, height: AREA, justifyContent: 'flex-end', borderRadius: radius.sm, backgroundColor: item.date === week.date ? colors.surfaceMuted : undefined }}
              >
                <View
                  style={{
                    height: height(item.total),
                    minHeight: item.total > 0 ? 4 : 0,
                    flexDirection: 'column-reverse',
                    borderRadius: radius.sm,
                    overflow: 'hidden',
                    borderWidth: item.partial && item.total > 0 ? 2 : 0,
                    borderStyle: 'dashed',
                    borderColor: colors.text,
                    backgroundColor: stacked ? undefined : item.partial ? colors.borderStrong : colors.link,
                  }}
                >
                  {stacked
                    ? item.segments.map(({ zone, value: points }) => (
                        <View key={zone} style={{ flex: points, backgroundColor: colors[zoneToken(zone)] }} />
                      ))
                    : null}
                </View>
              </Pressable>
            ))}
          </View>
          {usual !== null ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: height(usual), borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.text }} />
          ) : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: axisWidth }}>
        <Body muted>{formatDate(weeks[0].date)}</Body>
        <Body muted>{formatDate(weeks[weeks.length - 1].date)}</Body>
      </View>
      <Body muted>
        {usual !== null
          ? `Linha tracejada: seu habitual, ${pointsText(usual)} por semana. Barra com contorno tracejado: semana incompleta.`
          : 'Barra com contorno tracejado: semana incompleta.'}
      </Body>
      <View accessibilityLiveRegion="polite" style={{ backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm }}>
        <Stepper
          title={weekRange(week.date)}
          previous="Semana anterior"
          next="Próxima semana"
          onPrevious={index > 0 ? () => setPicked(weeks[index - 1].date) : undefined}
          onNext={index < weeks.length - 1 ? () => setPicked(weeks[index + 1].date) : undefined}
        />
        <Strong>{pointsText(week.total)}</Strong>
        {marks.length > 0 ? <Body>{marks.join(' · ')}</Body> : null}
        <Zones week={week} today={today} />
      </View>
    </View>
  );
}

/** A: every week split by zone. */
export function WeekColumns(props: WeeksProps) {
  return <Columns {...props} stacked />;
}

/** B: one total per week, the split only for the picked one. */
export function WeekTotals(props: WeeksProps) {
  return <Columns {...props} stacked={false} />;
}

/** C: a list from the latest week back, each row with its total in words. */
export function WeekList({ weeks, usual, today }: WeeksProps) {
  const { colors, spacing, radius } = useTheme();
  const [open, setOpen] = useState<string | null>(weeks[weeks.length - 1].date);
  const ext = extremes(weeks);
  const max = Math.max(usual ?? 0, ...weeks.map((week) => week.total), 1);
  return (
    <View style={{ gap: spacing.sm }}>
      {usual !== null ? <Body muted>{`Seu habitual: ${pointsText(usual)} por semana (traço na barra).`}</Body> : null}
      {[...weeks].reverse().map((week) => {
        const marks = tags(week, ext);
        const expanded = open === week.date;
        return (
          <View key={week.date} style={{ borderBottomWidth: 1, borderColor: colors.border, paddingBottom: spacing.sm, gap: spacing.sm }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={label(week, marks)}
              accessibilityState={{ expanded }}
              onPress={() => setOpen(expanded ? null : week.date)}
              style={{ minHeight: minTouch, justifyContent: 'center', gap: spacing.xs }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm }}>
                <Body>{weekRange(week.date)}</Body>
                <Strong>{pointsText(week.total)}</Strong>
              </View>
              <View style={{ height: 12, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted }}>
                <View
                  style={{
                    width: `${(week.total / max) * 100}%`,
                    height: 12,
                    borderRadius: radius.sm,
                    backgroundColor: week.partial ? colors.borderStrong : colors.link,
                    borderWidth: week.partial && week.total > 0 ? 2 : 0,
                    borderStyle: 'dashed',
                    borderColor: colors.text,
                  }}
                />
                {usual !== null ? (
                  <View style={{ position: 'absolute', left: `${(usual / max) * 100}%`, top: -2, width: 2, height: 16, backgroundColor: colors.text }} />
                ) : null}
              </View>
              {marks.length > 0 ? <Body muted>{marks.join(' · ')}</Body> : null}
            </Pressable>
            {expanded ? <Zones week={week} today={today} /> : null}
          </View>
        );
      })}
    </View>
  );
}
