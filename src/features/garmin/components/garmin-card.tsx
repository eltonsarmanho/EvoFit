import { router } from 'expo-router';
import { ChevronRight, Watch } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { connectionOf, GARMIN_COPY, lastSyncText } from '@/features/garmin/domain';
import { useForegroundTime } from '@/features/garmin/hooks';
import { useGarminState, useGarminSync } from '@/features/garmin/sync';
import { syncNotice } from '@/features/garmin/sync-notice';
import { useIsOnline } from '@/features/training/connectivity';
import type { GarminState } from '@/services/endpoints/garmin';
import { useTheme } from '@/theme/use-theme';

const INVITE = 'Conecte para ver seus treinos aqui.';
const UNKNOWN = 'Toque para ver a conexão.';

function stateLine(state: GarminState, readAt: number): string {
  const connection = connectionOf(state);
  if (connection === 'disconnected') return INVITE;
  if (connection === 'expired') return GARMIN_COPY.expired;
  return lastSyncText(state.last_successful_sync, readAt) ?? GARMIN_COPY.connected;
}

/** The Início entry to the watch screen, with the sync progress and failures (GARM-12, GARM-14). */
export function GarminCard() {
  const { colors, spacing, radius, typography } = useTheme();
  const online = useIsOnline();
  const state = useGarminState();
  const sync = useGarminSync();
  const now = useForegroundTime();
  // A finished sync shows in the "last sync" line, so only progress and problems replace it here.
  const notice = sync.phase === 'done' ? null : syncNotice(sync.phase, sync.newCount, online);
  const line = notice ?? (state.data ? stateLine(state.data, Math.max(now, state.dataUpdatedAt)) : UNKNOWN);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${GARMIN_COPY.title}. ${line}`}
      onPress={() => router.push('/relogio')}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
      ]}>
      <Watch size={24} color={colors.primary} />
      <View style={styles.text}>
        <Text style={[typography.body, styles.title, { color: colors.text }]}>{GARMIN_COPY.title}</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{line}</Text>
      </View>
      <ChevronRight size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  text: { flex: 1 },
  title: { fontWeight: '600' },
});
