import { Watch } from 'lucide-react-native';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { GARMIN_COPY, newActivitiesText } from '@/features/garmin/domain';
import { useAnnounce } from '@/features/garmin/hooks';
import { usePolar, usePolarState, type PolarLink } from '@/features/profile/polar';
import { useIsOnline } from '@/features/training/connectivity';
import { useTheme } from '@/theme/use-theme';

export const POLAR_COPY = {
  title: 'Relógio Polar',
  checking: 'Verificando a conexão…',
  connected: 'Conectado',
  disconnected: 'Não conectado',
  unknown: 'Não foi possível confirmar a conexão.',
  intro: 'Você vai entrar na sua conta Polar. O EvoFit não vê sua senha.',
  recentOnly: 'A Polar entrega só os treinos enviados ao Polar Flow depois da conexão.',
  canceled: 'Conexão cancelada.',
  consent: 'Aceite os consentimentos no Polar Flow e tente de novo.',
  connectFailed: 'Não foi possível conectar o Polar. Tente de novo.',
  syncFailed: 'Não foi possível sincronizar o Polar.',
  disconnectTitle: 'Desconectar o Polar?',
  disconnectMessage: 'Novos treinos do Polar deixam de chegar. Os já recebidos continuam no EvoFit.',
  disconnectFailed: 'Não foi possível desconectar o Polar. Tente de novo.',
} as const;

const CONNECT_NOTICE: Partial<Record<PolarLink, string>> = {
  canceled: POLAR_COPY.canceled,
  consent: POLAR_COPY.consent,
  failed: POLAR_COPY.connectFailed,
  unconfirmed: POLAR_COPY.unknown,
};

/** The Polar in the Perfil: connect, sync and disconnect without leaving the app (POL-01 a 09, 14, 15). */
export function PolarCard() {
  const { colors, spacing, radius, typography } = useTheme();
  const online = useIsOnline();
  const state = usePolarState();
  const { phase, newCount, link, sync, connect, disconnect } = usePolar();
  const connected = state.data?.is_authorized;

  const line = state.data
    ? connected
      ? POLAR_COPY.connected
      : POLAR_COPY.disconnected
    : state.isError
      ? POLAR_COPY.unknown
      : POLAR_COPY.checking;
  const syncNotice =
    phase === 'syncing'
      ? GARMIN_COPY.syncing
      : phase === 'done'
        ? newActivitiesText(newCount)
        : phase === 'failed'
          ? POLAR_COPY.syncFailed
          : null;
  const notice = connected
    ? link === 'disconnectFailed'
      ? POLAR_COPY.disconnectFailed
      : syncNotice
    : (CONNECT_NOTICE[link] ?? null);
  const failed = connected ? link === 'disconnectFailed' || phase === 'failed' : link !== 'canceled';
  useAnnounce(notice);

  const confirmDisconnect = () =>
    Alert.alert(
      POLAR_COPY.disconnectTitle,
      POLAR_COPY.disconnectMessage,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Desconectar', style: 'destructive', onPress: () => void disconnect() },
      ],
      { cancelable: true },
    );

  const muted = [typography.caption, { color: colors.textMuted }];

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
      {connected === false ? <Text style={[typography.body, { color: colors.text }]}>{POLAR_COPY.intro}</Text> : null}
      {connected ? <Text style={muted}>{POLAR_COPY.recentOnly}</Text> : null}
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={[typography.body, { color: failed ? colors.danger : colors.text }]}>
          {notice}
        </Text>
      ) : null}
      {state.data && !online ? <Text style={muted}>{GARMIN_COPY.needsInternet}</Text> : null}
      {!state.data && state.isError ? <Button label="Tentar de novo" onPress={() => void state.refetch()} /> : null}
      {connected === false ? (
        <Button
          label="Conectar Polar"
          onPress={() => void connect()}
          // A disconnection still reading the state holds the connection too.
          loading={link === 'connecting' || link === 'disconnecting'}
          disabled={!online}
        />
      ) : null}
      {connected ? (
        <>
          <Button
            label="Sincronizar Polar"
            onPress={() => void sync()}
            loading={phase === 'syncing'}
            disabled={!online || link === 'disconnecting'}
          />
          <Button
            label="Desconectar Polar"
            variant="destructive"
            onPress={confirmDisconnect}
            loading={link === 'disconnecting'}
            disabled={!online || phase === 'syncing'}
          />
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
