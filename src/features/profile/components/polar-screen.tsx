import { useEffect } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StackHeader } from '@/components/navigation/stack-header';
import { Button } from '@/components/ui/button';
import { GARMIN_COPY, lastSyncText, newActivitiesText } from '@/features/garmin/domain';
import { useAnnounce, useForegroundTime } from '@/features/garmin/hooks';
import { clearPolarNotice, usePolar, usePolarState, type PolarLink } from '@/features/profile/polar';
import { POLAR_COPY } from '@/features/profile/polar-copy';
import { useIsOnline } from '@/features/training/connectivity';
import { useTheme } from '@/theme/use-theme';

const CONNECT_NOTICE: Partial<Record<PolarLink, string>> = {
  canceled: POLAR_COPY.canceled,
  consent: POLAR_COPY.consent,
  failed: POLAR_COPY.connectFailed,
  unconfirmed: POLAR_COPY.unknown,
};

/** "Relógio Polar": connect, sync and disconnect without leaving the app (POL-01 a 09, 14, 15, 19, 20). */
export function PolarScreen() {
  const { colors, spacing, typography } = useTheme();
  const online = useIsOnline();
  const state = usePolarState();
  const { phase, newCount, link, sync, connect, disconnect } = usePolar();
  const now = useForegroundTime();
  const connected = state.data?.is_authorized;

  // As on the Garmin screen, a failed sync is not mentioned while offline.
  const syncNotice =
    phase === 'syncing'
      ? GARMIN_COPY.syncing
      : phase === 'done'
        ? newActivitiesText(newCount)
        : phase === 'failed' && online
          ? POLAR_COPY.syncFailed
          : null;
  const notice = connected
    ? (syncNotice ?? (link === 'connected' ? GARMIN_COPY.connectedNow : null))
    : (CONNECT_NOTICE[link] ?? null);
  const failed = connected ? phase === 'failed' : link !== 'canceled';
  const disconnectError = connected && link === 'disconnectFailed' ? POLAR_COPY.disconnectFailed : null;
  useAnnounce(disconnectError ?? notice);
  useEffect(() => clearPolarNotice, []);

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

  const body = [typography.body, { color: colors.text }];
  const muted = [typography.body, { color: colors.textMuted }];
  const status = notice ? (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[typography.body, { color: failed ? colors.danger : colors.text }]}>
      {notice}
    </Text>
  ) : null;
  const offline = online ? null : <Text style={muted}>{GARMIN_COPY.needsInternet}</Text>;

  const content = () => {
    if (!state.data) {
      if (!online) return offline;
      if (!state.isError) return <ActivityIndicator color={colors.primary} accessibilityLabel="Verificando o relógio" />;
      return (
        <>
          <Text accessibilityRole="alert" style={[typography.body, { color: colors.danger }]}>
            {POLAR_COPY.unknown}
          </Text>
          <Button label="Tentar de novo" onPress={() => void state.refetch()} />
        </>
      );
    }
    const last = lastSyncText(state.data.last_successful_sync, Math.max(now, state.dataUpdatedAt));
    return (
      <>
        <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
          {connected ? POLAR_COPY.connected : POLAR_COPY.disconnected}
        </Text>
        {connected ? (
          <>
            {last ? <Text style={muted}>{last}</Text> : null}
            <Text style={muted}>{POLAR_COPY.recentOnly}</Text>
            {status}
            {offline}
            <Button
              label="Sincronizar agora"
              onPress={() => void sync()}
              loading={phase === 'syncing'}
              disabled={!online || link === 'disconnecting'}
            />
            {disconnectError ? (
              <Text accessibilityRole="alert" style={[typography.body, { color: colors.danger }]}>
                {disconnectError}
              </Text>
            ) : null}
            <Button
              label="Desconectar relógio"
              variant="destructive"
              onPress={confirmDisconnect}
              loading={link === 'disconnecting'}
              disabled={!online || phase === 'syncing'}
            />
          </>
        ) : (
          <>
            <Text style={body}>{POLAR_COPY.intro}</Text>
            {status}
            {offline}
            <Button
              label="Conectar Polar"
              onPress={() => void connect()}
              // A disconnection still reading the state holds the connection too.
              loading={link === 'connecting' || link === 'disconnecting'}
              disabled={!online}
            />
          </>
        )}
      </>
    );
  };

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <StackHeader title={POLAR_COPY.title} parent="/perfil" backTitle="Voltar" />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>{content()}</ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
