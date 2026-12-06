import { Stack, router, type Href } from 'expo-router';
import { ArrowLeft, ChevronLeft } from 'lucide-react-native';
import { useMemo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

type StackHeaderProps = {
  title: string;
  /** Where "Voltar" goes when the screen has no previous screen in its stack (deep link). */
  parent: Href;
  /** iOS label of the native back; defaults to the title of the previous screen. */
  backTitle?: string;
};

/**
 * The native bar of a pushed screen (NAV-01..03): title, theme tokens and the platform back. With a previous
 * screen in its stack the native back stays (NAV-05); without one, a "Voltar" button replaces the route
 * with the logical parent (NAV-06). `router.canGoBack()` is not used: it is global and answers true from
 * the tab history on a deep link, where `router.back()` would land on another tab.
 */
export function StackHeader({ title, parent, backTitle }: StackHeaderProps) {
  const { colors, typography } = useTheme();
  const options = useMemo(
    () => ({
      headerShown: true,
      title,
      headerBackTitle: backTitle,
      headerTintColor: colors.primary,
      headerStyle: { backgroundColor: colors.surface },
      headerTitleStyle: { color: colors.text, fontWeight: typography.heading.fontWeight },
      // Edge swipe only: the workout pager uses horizontal swipes on the rest of the screen (NAV-21).
      fullScreenGestureEnabled: false,
      headerLeft: ({ canGoBack }: { canGoBack?: boolean }) => (canGoBack ? null : <UpButton parent={parent} />),
    }),
    [title, backTitle, parent, colors, typography],
  );
  return <Stack.Screen options={options} />;
}

function UpButton({ parent }: { parent: Href }) {
  const { colors, spacing, typography } = useTheme();
  const ios = Platform.OS === 'ios';
  const Icon = ios ? ChevronLeft : ArrowLeft;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Voltar"
      onPress={() => router.replace(parent)}
      style={[styles.target, { gap: spacing.xs }]}>
      <View testID={ios ? 'back-chevron' : 'back-arrow'}>
        <Icon color={colors.primary} />
      </View>
      {ios ? <Text style={[typography.body, { color: colors.primary }]}>Voltar</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Minimum touch target of the platform guidelines (NAV-10).
  target: { minWidth: 44, minHeight: 44, flexDirection: 'row', alignItems: 'center' },
});
