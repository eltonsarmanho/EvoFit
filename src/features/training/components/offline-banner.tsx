import { WifiOff } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { useIsOnline } from '@/features/training/connectivity';
import { useTheme } from '@/theme/use-theme';

export const OFFLINE_MESSAGE = 'Sem conexão. Seus registros ficam no aparelho e são enviados quando a conexão voltar.';

/** Notice shown only while there is no connection (TRAIN-35). */
export function OfflineBanner({ message = OFFLINE_MESSAGE }: { message?: string }) {
  const online = useIsOnline();
  const { colors, spacing, radius, typography } = useTheme();
  return (
    // The region is always there, so Android announces the banner when it appears.
    <View collapsable={false} accessibilityLiveRegion="polite" style={online ? styles.empty : undefined}>
      {online ? null : (
        <View
          accessible
          accessibilityRole="alert"
          style={[
            styles.row,
            { backgroundColor: colors.surfaceMuted, borderColor: colors.warning, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
          ]}>
          <WifiOff size={20} color={colors.warning} />
          <Text style={[typography.caption, styles.text, { color: colors.text }]}>{message}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  text: { flex: 1 },
  empty: { position: 'absolute' },
});
