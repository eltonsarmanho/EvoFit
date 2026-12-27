/** TEMPORARY design lab (evolution-insights): three ways to show sessions per heart-rate zone. */
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import type { IntensityRow } from '@/features/evolution/domain/charts';
import { zoneName } from '@/features/evolution/domain/copy';
import { sessionsText, share, topZones, totalSessions } from '@/features/evolution/domain/insights';
import { minTouch, type ThemeColors } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Body, Strong } from './parts';

export type IntensityProps = {
  rows: IntensityRow[];
  /** Sessions of the earlier days, to compare; `null` when there is nothing comparable. */
  earlier: IntensityRow[] | null;
  days: number;
};

const zoneToken = (zone: number) => `zone${zone}` as keyof ThemeColors;
const RANGE = ['menos de 50%', 'de 50% a 60%', 'de 60% a 70%', 'de 70% a 80%', 'de 80% a 90%', '90% ou mais'];
const meaning = (zone: number) => `Frequência cardíaca média da sessão: ${RANGE[zone]} da sua máxima.`;
const amount = (row: IntensityRow, total: number) => `${sessionsText(row.value)} · ${share(row.value, total)}%`;

/** A row that opens its explanation in place. */
function Expandable({ label, children, detail }: { label: string; children: ReactNode; detail: ReactNode }) {
  const { colors, spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <View style={{ gap: spacing.xs }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={{ minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
      >
        <View style={{ flex: 1, gap: spacing.xs }}>{children}</View>
        <Chevron size={18} color={colors.textMuted} />
      </Pressable>
      {open ? detail : null}
    </View>
  );
}

function Bar({ zone, percent, height = 14 }: { zone: number; percent: number; height?: number }) {
  const { colors, radius } = useTheme();
  return (
    <View style={{ height, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted }}>
      <View style={{ width: `${percent}%`, minWidth: percent > 0 ? 4 : 0, height, borderRadius: radius.sm, backgroundColor: colors[zoneToken(zone)] }} />
    </View>
  );
}

/** A: the whole period as one bar, split by zone, with the list in the same order. */
export function ZoneStrip({ rows }: IntensityProps) {
  const { colors, spacing, radius } = useTheme();
  const total = totalSessions(rows);
  return (
    <View style={{ gap: spacing.sm }}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${sessionsText(total)} divididas por zona, detalhadas na lista a seguir.`}
        style={{ flexDirection: 'row', height: 32, gap: 2, borderRadius: radius.sm, overflow: 'hidden' }}
      >
        {rows
          .filter((row) => row.value > 0)
          .map(({ zone, value: count }) => (
            <View key={zone} style={{ flex: count, backgroundColor: colors[zoneToken(zone)] }} />
          ))}
      </View>
      {rows
        .filter((row) => row.value > 0)
        .map((row) => (
          <Expandable
            key={row.zone}
            label={`${zoneName(row.zone)}: ${amount(row, total)}`}
            detail={<Body>{meaning(row.zone)}</Body>}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors[zoneToken(row.zone)] }} />
              <Strong>{zoneName(row.zone)}</Strong>
              <Body>{amount(row, total)}</Body>
            </View>
          </Expandable>
        ))}
    </View>
  );
}

/** B: a ladder from the hardest to the lightest, with the most frequent step tagged. */
export function ZoneLadder({ rows }: IntensityProps) {
  const { colors, spacing, radius } = useTheme();
  const total = totalSessions(rows);
  const max = Math.max(...rows.map((row) => row.value));
  const top = topZones(rows).map((row) => row.zone);
  return (
    <View style={{ gap: spacing.xs }}>
      {[...rows].reverse().map((row) => {
        const main = top.includes(row.zone);
        return (
          <View
            key={row.zone}
            style={{ paddingHorizontal: spacing.sm, borderRadius: radius.md, backgroundColor: main ? colors.surfaceMuted : undefined }}
          >
            <Expandable
              label={`${zoneName(row.zone)}: ${amount(row, total)}${main ? ', mais frequente' : ''}`}
              detail={<Body>{meaning(row.zone)}</Body>}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm }}>
                <Strong>{zoneName(row.zone)}</Strong>
                <Body>{amount(row, total)}</Body>
              </View>
              <Bar zone={row.zone} percent={(row.value / max) * 100} height={main ? 20 : 10} />
              {main ? <Body>Mais frequente</Body> : null}
            </Expandable>
          </View>
        );
      })}
    </View>
  );
}

const GROUPS = [
  { name: 'Forte', zones: [4, 5], mark: 4 },
  { name: 'Moderada', zones: [3], mark: 3 },
  { name: 'Leve', zones: [0, 1, 2], mark: 1 },
];
/** One dot per session stops being countable past this. */
const MAX_DOTS = 60;

/** C: three effort groups, one dot per session, the six zones one tap away. */
export function ZoneLevels({ rows, earlier, days }: IntensityProps) {
  const { colors, spacing, radius } = useTheme();
  const total = totalSessions(rows);
  const before = earlier ? totalSessions(earlier) : 0;
  const sum = (list: IntensityRow[], zones: number[]) =>
    list.filter((row) => zones.includes(row.zone)).reduce((value, row) => value + row.value, 0);
  return (
    <View style={{ gap: spacing.sm }}>
      {GROUPS.map((group) => {
        const value = sum(rows, group.zones);
        const percent = share(value, total);
        const text = `${group.name}: ${sessionsText(value)} · ${percent}%`;
        return (
          <View key={group.name} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md }}>
            <Expandable
              label={text}
              detail={
                <View style={{ gap: spacing.xs, paddingBottom: spacing.sm }}>
                  {rows
                    .filter((row) => group.zones.includes(row.zone))
                    .map((row) => (
                      <Body key={row.zone}>{`${zoneName(row.zone)} (${RANGE[row.zone]}): ${sessionsText(row.value)}`}</Body>
                    ))}
                </View>
              }
            >
              <Strong>{text}</Strong>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {Array.from({ length: Math.min(value, MAX_DOTS) }, (_, i) => (
                  <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors[zoneToken(group.mark)] }} />
                ))}
              </View>
              {before >= 5 ? <Body muted>{`Nos ${90 - days} dias anteriores: ${share(sum(earlier!, group.zones), before)}%`}</Body> : null}
            </Expandable>
          </View>
        );
      })}
    </View>
  );
}
