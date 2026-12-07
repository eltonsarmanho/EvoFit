import { Watch } from 'lucide-react-native';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { GARMIN_COPY, newActivitiesText } from '@/features/garmin/domain';
import { useAnnounce } from '@/features/garmin/hooks';
import { usePolarState, usePolarSync } from '@/features/profile/polar';
import { useIsOnline } from '@/features/training/connectivity';
import { useTheme } from '@/theme/use-theme';

export const POLAR_COPY = {
  title: 'Relógio Polar',
  checking: 'Verificando a conexão…',
  connected: 'Conectado',
  disconnected: 'Não conectado',
  unknown: 'Não foi possível confirmar a conexão.',
  onWebsite: 'Conecte o Polar pelo site do EvoFit.',
  failed: 'Não foi possível sincronizar o Polar.',
} as const;

/** The Polar connects on the website; here the student sees the state and syncs (PROF-14 a 17). */
export function PolarCard() {
  const { colors, spacing, radius, typography } = useTheme();
  const online = useIsOnline();
  const state = usePolarState();
  const { phase, newCount, sync } = usePolarSync();
  const connected = state.data?.is_authorized;

  const line = state.data
    ? connected
      ? POLAR_COPY.connected
      : POLAR_COPY.disconnected
    : state.isError
      ? POLAR_COPY.unknown
      : POLAR_COPY.checking;
  const notice =
    phase === 'syncing'
      ? GARMIN_COPY.syncing
      : phase === 'done'
        ? newActivitiesText(newCount)
        : phase === 'failed'
          ? POLAR_COPY.failed
          : null;
  useAnnounce(notice);

  const muted = [typography.caption, { color: colors.textMuted }];
  const { webUrl } = env;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
      ]}>
      <View style={[styles.head, { gap: spacing.md }]}>
        <Watch size={24} color={colors.primary} />
        <View style={styles.text} accessible accessibilityLabel={`${POLAR_COPY.title}. ${line}`}>
          <Text style={[typography.body, styles.title, { color: colors.text }]}>{POLAR_COPY.title}</Text>
          <Text style={muted}>{line}</Text>
        </View>
      </View>
      {connected === false ? (
        <>
          <Text style={[typography.body, { color: colors.text }]}>{POLAR_COPY.onWebsite}</Text>
          {webUrl ? (
            <Button label="Abrir o site" onPress={() => void Linking.openURL(webUrl).catch(() => undefined)} />
          ) : null}
        </>
      ) : null}
      {!state.data && state.isError ? <Button label="Tentar de novo" onPress={() => void state.refetch()} /> : null}
      {connected ? (
        <>
          {notice ? (
            <Text
              accessibilityLiveRegion="polite"
              style={[typography.body, { color: phase === 'failed' ? colors.danger : colors.text }]}>
              {notice}
            </Text>
          ) : null}
          {online ? null : <Text style={muted}>{GARMIN_COPY.needsInternet}</Text>}
          <Button label="Sincronizar Polar" onPress={() => void sync()} loading={phase === 'syncing'} disabled={!online} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  head: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
  title: { fontWeight: '600' },
});
