import { Text, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

/**
 * The title of a tab, which also offers "Atualizar" to the screen reader, since it cannot pull the screen down
 * (WCAG 2.5.7). The action is on a `View`: on iOS a `Text` does not carry custom actions.
 */
export function ScreenTitle({ title, onRefresh }: { title: string; onRefresh: () => void }) {
  const { colors, typography } = useTheme();

  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={title}
      accessibilityActions={[{ name: 'refresh', label: 'Atualizar' }]}
      onAccessibilityAction={onRefresh}>
      <Text style={[typography.title, { color: colors.text }]}>{title}</Text>
    </View>
  );
}
