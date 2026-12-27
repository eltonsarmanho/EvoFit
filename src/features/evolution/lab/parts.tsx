/** TEMPORARY design lab (evolution-insights): pieces shared by the alternatives. */
import { Award, ChevronLeft, ChevronRight, CircleHelp, Repeat, Shuffle, TrendingUp, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { KIND_LABEL, type InsightKind, type Insights } from '@/features/evolution/domain/insights';
import { fonts, minTouch } from '@/theme/tokens';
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

/** Previous and next around a title: the exact way to a value when the marks are narrower than a finger. */
export function Stepper({
  title,
  previous,
  next,
  onPrevious,
  onNext,
}: {
  title: string;
  previous: string;
  next: string;
  /** `undefined` at the end of the list disables the button. */
  onPrevious?: () => void;
  onNext?: () => void;
}) {
  const { colors, typography } = useTheme();
  const button = (label: string, Icon: LucideIcon, onPress?: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.step, { opacity: onPress ? 1 : 0.4 }]}
    >
      <Icon size={22} color={colors.text} />
    </Pressable>
  );
  return (
    <View style={styles.row}>
      {button(previous, ChevronLeft, onPrevious)}
      <Text accessibilityRole="header" style={[typography.body, styles.title, { color: colors.text }]}>
        {title}
      </Text>
      {button(next, ChevronRight, onNext)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  step: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center', fontFamily: fonts.textSemibold },
});
