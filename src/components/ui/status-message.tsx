import { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/use-theme';

/** Speaks a new message on iOS, which has no live regions (WCAG 4.1.3). Android uses `accessibilityLiveRegion`. */
export function useAnnounce(message: string | null | undefined): void {
  useEffect(() => {
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}

/**
 * A result or an error, on screen and spoken by the screen reader (HARD-07). Render it always and give it
 * `null` when there is nothing to say: Android only announces changes inside a region already on screen.
 */
export function StatusMessage({
  message,
  tone = 'text',
  variant = 'body',
  style,
}: {
  message: string | null | undefined;
  tone?: 'text' | 'success' | 'warning' | 'danger';
  variant?: 'body' | 'caption';
  style?: StyleProp<TextStyle>;
}) {
  const { colors, typography } = useTheme();
  useAnnounce(message);

  return (
    // Empty, it leaves the layout, so it never opens a gap between its neighbours.
    <View accessibilityLiveRegion="polite" style={message ? undefined : styles.empty}>
      {message ? (
        <Text accessibilityRole="alert" style={[typography[variant], { color: colors[tone] }, style]}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { position: 'absolute' },
});
