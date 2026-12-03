import { useColorScheme } from 'react-native';

import { palette, radius, spacing, typography, type ThemeColors } from './tokens';

export function useTheme() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors: ThemeColors = palette[scheme];
  return { scheme, colors, spacing, radius, typography };
}
