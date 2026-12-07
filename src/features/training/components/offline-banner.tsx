import { WifiOff } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { useAnnounce } from '@/components/ui/status-message';
import { useIsOnline } from '@/features/training/connectivity';
import { useTheme } from '@/theme/use-theme';

export const OFFLINE_MESSAGE = 'Sem conexão. Seus registros ficam no aparelho e são enviados quando a conexão voltar.';

/** Notice shown only while there is no connection (TRAIN-35). */
export function OfflineBanner({ message = OFFLINE_MESSAGE }: { message?: string }) {
  const online = useIsOnline();
  const { colors, spacing, radius, typography } = useTheme();
  useAnnounce(online ? null : message);
  if (online) return null;

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.row,
        { backgroundColor: colors.surfaceMuted, borderColor: colors.warning, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
      ]}>
      <WifiOff size={20} color={colors.warning} />
      <Text style={[typography.caption, styles.text, { color: colors.text }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  text: { flex: 1 },
});
