import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/use-theme';

/** Speaks a new message on iOS, which has no live regions (WCAG 4.1.3). Android uses `accessibilityLiveRegion`. */
export function useAnnounce(message: string | null | undefined): void {
  useEffect(() => {
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}

/**
 * Android only announces changes inside a region already on screen. A component mounted together with its text
 * gets it one frame later, so that change exists. iOS announces by itself and shows it at once.
 */
function useAfterRegion(message: string | null | undefined) {
  const [ready, setReady] = useState(Platform.OS !== 'android');
  useEffect(() => {
    if (ready) return;
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  return ready ? message : null;
}

/**
 * A result or an error, on screen and spoken by the screen reader (HARD-07). Give it `null` when there is
 * nothing to say.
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
  const shown = useAfterRegion(message);

  return (
    // Empty, it leaves the layout, so it never opens a gap between its neighbours.
    // `collapsable={false}`: a bare View is flattened away on Android, and the region with it.
    <View collapsable={false} accessibilityLiveRegion="polite" style={shown ? undefined : styles.empty}>
      {shown ? (
        <Text accessibilityRole="alert" style={[typography[variant], { color: colors[tone] }, style]}>
          {shown}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { position: 'absolute' },
});
