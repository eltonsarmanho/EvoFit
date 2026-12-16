import { Text } from 'react-native';

import { WATCH_COPY } from '@/features/watches/copy';
import { useTheme } from '@/theme/use-theme';

/** "Só um relógio fica conectado": said before the student connects another watch (WATCH-06, WATCH-07). */
export function WatchNotice() {
  const { colors, typography } = useTheme();
  return <Text style={[typography.body, { color: colors.textMuted }]}>{WATCH_COPY.onlyOne}</Text>;
}
