import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { canGo, monthLabel, type MonthRef } from '@/features/diary/domain/calendar';
import { largeText } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

type MonthHeaderProps = {
  /** The month on screen. */
  view: MonthRef;
  /** The current month, the center of the navigation window. */
  today: MonthRef;
  onShift: (delta: -1 | 1) => void;
};

/** The month by name and the buttons to move between months, blocked at the window limits (DIARY-02, DIARY-03). */
export function MonthHeader({ view, today, onShift }: MonthHeaderProps) {
  const { colors, spacing, typography } = useTheme();
  const large = useFontScale() >= largeText;

  return (
    <View style={{ gap: spacing.md }}>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        {monthLabel(view.year, view.month)}
      </Text>
      <View style={[!large && styles.row, { gap: spacing.md }]}>
        <View style={!large && styles.fill}>
          <Button label="Mês anterior" disabled={!canGo(view, -1, today)} onPress={() => onShift(-1)} />
        </View>
        <View style={!large && styles.fill}>
          <Button label="Próximo mês" disabled={!canGo(view, 1, today)} onPress={() => onShift(1)} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  fill: { flex: 1 },
});
