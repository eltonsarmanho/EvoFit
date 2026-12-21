import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { largeText, minTouch } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

type ListRowProps = {
  icon: LucideIcon;
  label: string;
  /** The current state, beside the label. */
  value?: string;
  onPress: () => void;
  role?: 'button' | 'link';
  /** Something that erases data. */
  danger?: boolean;
  first?: boolean;
};

/** One line of the Perfil list: what it is, how it is now and the arrow. */
export function ListRow({ icon: Icon, label, value, onPress, role = 'button', danger = false, first = false }: ListRowProps) {
  const { colors, spacing, typography } = useTheme();
  const large = useFontScale() >= largeText;

  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={onPress}
      style={[styles.row, { gap: spacing.md, paddingVertical: spacing.sm, borderTopColor: colors.border, borderTopWidth: first ? 0 : 1 }]}>
      <Icon size={20} color={danger ? colors.danger : colors.link} />
      <View style={[styles.text, !large && styles.side, { gap: spacing.xs }]}>
        <Text style={[typography.body, styles.label, { color: danger ? colors.danger : colors.text }]}>{label}</Text>
        {value ? <Text style={[typography.caption, { color: colors.textMuted }]}>{value}</Text> : null}
      </View>
      <ChevronRight size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  text: { flex: 1 },
  side: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  label: { flexGrow: 1 },
});
