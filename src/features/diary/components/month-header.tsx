import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { canGo, monthLabel, type MonthRef } from '@/features/diary/domain/calendar';
import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type MonthHeaderProps = {
  /** The month on screen. */
  view: MonthRef;
  /** The current month, the center of the navigation window. */
  today: MonthRef;
  onShift: (delta: -1 | 1) => void;
};

/** The month by name between the arrows that move to the others, blocked at the window limits (DIARY-02, DIARY-03, UXS-21). */
export function MonthHeader({ view, today, onShift }: MonthHeaderProps) {
  const { colors, spacing, typography } = useTheme();

  return (
    <View style={[styles.row, { gap: spacing.sm }]}>
      <Arrow label="Mês anterior" Icon={ChevronLeft} disabled={!canGo(view, -1, today)} onPress={() => onShift(-1)} />
      <Text accessibilityRole="header" style={[typography.heading, styles.name, { color: colors.text }]}>
        {monthLabel(view.year, view.month)}
      </Text>
      <Arrow label="Próximo mês" Icon={ChevronRight} disabled={!canGo(view, 1, today)} onPress={() => onShift(1)} />
    </View>
  );
}

function Arrow({ label, Icon, disabled, onPress }: { label: string; Icon: LucideIcon; disabled: boolean; onPress: () => void }) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.arrow, { borderColor: colors.borderStrong, borderRadius: radius.md, opacity: disabled ? 0.4 : 1 }]}>
      <Icon size={22} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1, textAlign: 'center' },
  arrow: { width: minTouch, height: minTouch, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
