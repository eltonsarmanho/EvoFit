/** One column per week split by zone, with the usual effort as a dashed line (EVI-10, EVI-20). */
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { integerTicks } from '@/components/charts/scale';
import { weekDetail } from '@/features/evolution/domain/charts';
import { pointsNumber, pointsText, zoneTitle } from '@/features/evolution/domain/copy';
import { formatDate } from '@/features/evolution/domain/format';
import { extremes, PARTIAL_LABEL, type Week } from '@/features/evolution/domain/insights';
import { fonts, minTouch, type ThemeColors } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

import { Body } from './insight-card';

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
function tags(week: Week, today: string, ext: ReturnType<typeof extremes>): string[] {
  // A copy read during a week that has since ended: still incomplete, no longer in progress.
  const over = week.partial === 'current' && !weekDetail(week, today).inProgress;
  return [
    ...(week.partial ? [PARTIAL_LABEL[over ? 'start' : week.partial]] : []),
    ...(ext?.high === week.date ? ['maior esforço'] : []),
    ...(ext?.low === week.date ? ['menor esforço'] : []),
  ];
}

const label = (week: Week, today: string, list: string[]) =>
  [weekDetail(week, today).accessibilityLabel, ...list].join(', ');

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
          <Body>{`${zoneTitle(segment.zone)}: ${pointsText(segment.value)}`}</Body>
        </View>
      ))}
    </View>
  );
}

/** An incomplete week is dashed and left out of the usual effort, of the highest and of the lowest week. */
export function WeeksChart({ weeks, usual, today }: WeeksProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const [picked, setPicked] = useState<string | null>(null);
  const found = weeks.findIndex((week) => week.date === picked);
  const index = found >= 0 ? found : weeks.length - 1;
  const week = weeks[index];
  const ext = extremes(weeks);
  const axis = integerTicks(Math.max(usual ?? 0, ...weeks.map((w) => w.total)));
  const height = (value: number) => (value / axis.max) * AREA;
  const marks = tags(week, today, ext);
  const axisWidth = AXIS * Math.max(1, useFontScale());
  // Every color on the columns has its name written, not only the zones of the picked week (ECL-07).
  const zones = [...new Set(weeks.flatMap((w) => w.segments.map((segment) => segment.zone)))].sort();

  /** 44 pt buttons, since the columns of 14 weeks are narrower than a finger. */
  const step = (name: string, Icon: LucideIcon, onPress?: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.step, { opacity: onPress ? 1 : 0.4 }]}
    >
      <Icon size={22} color={colors.text} />
    </Pressable>
  );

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
                testID={`column-${item.date}`}
                accessibilityRole="button"
                accessibilityLabel={label(item, today, tags(item, today, ext))}
                accessibilityState={{ selected: item.date === week.date }}
                onPress={() => setPicked(item.date)}
                style={{
                  flex: 1,
                  height: AREA,
                  justifyContent: 'flex-end',
                  borderRadius: radius.sm,
                  backgroundColor: item.date === week.date ? colors.surfaceMuted : undefined,
                  // An outline too, so the picked week is not told by color alone (ECL-06).
                  borderWidth: item.date === week.date ? 2 : 0,
                  borderColor: colors.text,
                }}
              >
                <View
                  testID={`week-bar-${item.date}`}
                  style={{
                    height: height(item.total),
                    // An incomplete week without points keeps its dashed outline.
                    minHeight: item.total > 0 ? 4 : item.partial ? 8 : 0,
                    flexDirection: 'column-reverse',
                    borderRadius: radius.sm,
                    overflow: 'hidden',
                    borderWidth: item.partial ? 2 : 0,
                    borderStyle: 'dashed',
                    borderColor: colors.text,
                  }}
                >
                  {item.segments.map(({ zone, value: points }) => (
                    <View key={zone} style={{ flex: points, backgroundColor: colors[zoneToken(zone)] }} />
                  ))}
                </View>
              </Pressable>
            ))}
          </View>
          {usual !== null ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: height(usual), borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.text }} />
          ) : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between', paddingLeft: axisWidth }}>
        <Body muted>{`semana de ${formatDate(weeks[0].date)}`}</Body>
        {weeks.length > 1 ? <Body muted>{`semana de ${formatDate(weeks[weeks.length - 1].date)}`}</Body> : null}
      </View>
      <Body muted>
        {usual !== null
          ? `Linha tracejada: seu habitual, ${pointsText(usual)} por semana. Barra com contorno tracejado: semana incompleta.`
          : 'Barra com contorno tracejado: semana incompleta.'}
      </Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {zones.map((zone) => (
          <View key={zone} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors[zoneToken(zone)] }} />
            <Body muted>{zoneTitle(zone)}</Body>
          </View>
        ))}
      </View>
      <View accessibilityLiveRegion="polite" style={{ backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm }}>
        <View style={styles.row}>
          {step('Semana anterior', ChevronLeft, index > 0 ? () => setPicked(weeks[index - 1].date) : undefined)}
          <Text accessibilityRole="header" style={[typography.body, styles.heading, { color: colors.text }]}>
            {weekDetail(week, today).heading}
          </Text>
          {step('Próxima semana', ChevronRight, index < weeks.length - 1 ? () => setPicked(weeks[index + 1].date) : undefined)}
        </View>
        {marks.length > 0 ? <Body>{marks.join(' · ')}</Body> : null}
        <Zones week={week} today={today} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  step: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  heading: { flex: 1, textAlign: 'center', fontFamily: fonts.textSemibold },
});
