import { useEffect } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StatusMessage } from '@/components/ui/status-message';
import { StackHeader } from '@/components/navigation/stack-header';
import { Button } from '@/components/ui/button';
import { connectionOf, GARMIN_COPY, lastSyncText, newActivitiesText } from '@/features/garmin/domain';
import { useForegroundTime } from '@/features/garmin/hooks';
import { useGarminState } from '@/features/garmin/sync';
import { clearPolarNotice, usePolar, usePolarState, type PolarLink } from '@/features/profile/polar';
import { POLAR_COPY } from '@/features/profile/polar-copy';
import { useIsOnline } from '@/features/training/connectivity';
import { WatchNotice } from '@/features/watches/components/watch-notice';
import { SwitchWatch } from '@/features/watches/components/switch-watch';
import { WATCH_COPY } from '@/features/watches/copy';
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
  const garmin = useGarminState();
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
    ? link === 'otherStays'
      ? WATCH_COPY.otherStays('Garmin')
      : (syncNotice ?? (link === 'connected' ? GARMIN_COPY.connectedNow : null))
    : (CONNECT_NOTICE[link] ?? null);
  const failed = connected ? phase === 'failed' || link === 'otherStays' : link !== 'canceled';
  // Connecting this watch disconnects the Garmin, so the student is told before (WATCH-07).
  const garminConnected = garmin.data !== undefined && connectionOf(garmin.data) !== 'disconnected';
  const disconnectError = connected && link === 'disconnectFailed' ? POLAR_COPY.disconnectFailed : null;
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
  const status = <StatusMessage message={notice} tone={failed ? 'danger' : 'text'} />;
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
            {garminConnected ? null : <SwitchWatch />}
            <StatusMessage message={disconnectError} tone="danger" />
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
            {garminConnected ? <WatchNotice /> : null}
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
      <StackHeader title={POLAR_COPY.title} parent="/" backTitle="Voltar" />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>{content()}</ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
