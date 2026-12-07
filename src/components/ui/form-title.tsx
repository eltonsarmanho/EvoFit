import { Text } from 'react-native';

import { useFocusOnOpen } from '@/components/ui/use-focus-on-open';
import { useTheme } from '@/theme/use-theme';

/** The title of a form that opens in place of the screen's content, where the screen reader goes. */
export function FormTitle({ children }: { children: string }) {
  const { colors, typography } = useTheme();
  const ref = useFocusOnOpen();

  return (
    <Text ref={ref} accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
      {children}
    </Text>
  );
}
