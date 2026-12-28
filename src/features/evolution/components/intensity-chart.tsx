/** Sessions per heart-rate zone as one whole bar, each zone opening its meaning (EVI-09, EVI-20). */
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import type { IntensityRow } from '@/features/evolution/domain/charts';
import { ZONE_RANGES, zoneTitle } from '@/features/evolution/domain/copy';
import { sessionsText, share, totalSessions } from '@/features/evolution/domain/insights';
import { minTouch, type ThemeColors } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Body, Strong } from './insight-card';

const zoneToken = (zone: number) => `zone${zone}` as keyof ThemeColors;
const meaning = (zone: number) => `Frequência cardíaca média da sessão: ${ZONE_RANGES[zone]} da sua máxima.`;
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

/** The whole period as one bar, split by zone, with the list in the same order. */
export function IntensityChart({ rows }: { rows: IntensityRow[] }) {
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
            <View key={zone} testID={`bar-${zone}`} style={{ flex: count, backgroundColor: colors[zoneToken(zone)] }} />
          ))}
      </View>
      {rows
        .filter((row) => row.value > 0)
        .map((row) => (
          <Expandable
            key={row.zone}
            label={`${zoneTitle(row.zone)}: ${amount(row, total)}`}
            detail={<Body>{meaning(row.zone)}</Body>}
          >
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors[zoneToken(row.zone)] }} />
              <Strong>{zoneTitle(row.zone)}</Strong>
              <Body>{amount(row, total)}</Body>
            </View>
          </Expandable>
        ))}
    </View>
  );
}
