/** The conclusion shown before each effort chart, and the two text styles the charts share (evolution-insights). */
import { Award, CircleHelp, Repeat, Shuffle, TrendingUp, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { KIND_LABEL, type InsightKind, type Insights } from '@/features/evolution/domain/insights';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const ICONS: Record<InsightKind, LucideIcon> = {
  achievement: Award,
  evolution: TrendingUp,
  consistency: Repeat,
  routine: Shuffle,
  attention: TriangleAlert,
  insufficient: CircleHelp,
};

/** The conclusion before the chart: the category written with its icon, one highlight and up to two complements. */
export function InsightCard({ insights }: { insights: Insights }) {
  const { colors, spacing, typography } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      {[insights.headline, ...insights.extra].map(({ kind, text }, index) => {
        const Icon = ICONS[kind];
        const tint = kind === 'attention' ? colors.warning : colors.link;
        return (
          <View key={text} accessible accessibilityLabel={`${KIND_LABEL[kind]}: ${text}`} style={{ gap: spacing.xs }}>
            <View style={[styles.row, { gap: spacing.xs }]}>
              <Icon size={16} color={tint} />
              <Text style={[typography.caption, { color: colors.textMuted }]}>{KIND_LABEL[kind]}</Text>
            </View>
            <Text style={[index === 0 ? typography.heading : typography.body, { color: colors.text }]}>{text}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function Strong({ children }: { children: string }) {
  const { colors, typography } = useTheme();
  return <Text style={[typography.body, { color: colors.text, fontFamily: fonts.textSemibold }]}>{children}</Text>;
}

export function Body({ children, muted = false }: { children: string; muted?: boolean }) {
  const { colors, typography } = useTheme();
  return <Text style={[muted ? typography.caption : typography.body, { color: muted ? colors.textMuted : colors.text }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
