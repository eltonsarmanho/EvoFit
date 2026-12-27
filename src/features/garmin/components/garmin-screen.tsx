import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StatusMessage } from '@/components/ui/status-message';
import { StackHeader } from '@/components/navigation/stack-header';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { useSession } from '@/features/auth/session';
import { ConnectForm } from '@/features/garmin/components/connect-form';
import { canSendPassword, connectionOf, GARMIN_COPY, lastSyncText } from '@/features/garmin/domain';
import { useForegroundTime } from '@/features/garmin/hooks';
import { garminKeys, resetGarminSync, syncGarmin, useGarminState, useGarminSync } from '@/features/garmin/sync';
import { syncNotice } from '@/features/garmin/sync-notice';
import { dropPolar, usePolarState } from '@/features/profile/polar';
import { useIsOnline } from '@/features/training/connectivity';
import { SwitchWatch } from '@/features/watches/components/switch-watch';
import { WatchNotice } from '@/features/watches/components/watch-notice';
import { WATCH_COPY } from '@/features/watches/copy';
import { disconnectGarmin, type GarminState } from '@/services/endpoints/garmin';
import { useTheme } from '@/theme/use-theme';

/** "Relógio Garmin": connection state, connect, sync now and disconnect (GARM-01, 05, 08..10, 12..14). */
export function GarminScreen() {
  const { colors, spacing, typography } = useTheme();
  const client = useQueryClient();
  const userId = useSession((s) => (s.status === 'authenticated' ? String(s.session.user.id) : null));
  const online = useIsOnline();
  const state = useGarminState();
  const polar = usePolarState();
  const sync = useGarminSync();
  const [justConnected, setJustConnected] = useState(false);
  const [polarStays, setPolarStays] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [disconnectError, setDisconnectError] = useState(false);
  const now = useForegroundTime();
  const notice = syncNotice(sync.phase, sync.newCount, online);

  /** The server confirmed the change: show it at once, then read the state again. */
  const apply = (patch: Partial<GarminState>) => {
    client.setQueryData<GarminState>(garminKeys.state, (old) => old && { ...old, ...patch });
    void client.invalidateQueries({ queryKey: garminKeys.state }).catch(() => undefined);
  };

  const onConnected = () => {
    setJustConnected(true);
    apply({ has_credentials: true, is_token_valid: true, needs_reauthentication: false });
    if (userId !== null) {
      void syncGarmin(userId);
      // Only one watch stays connected: the Polar goes after the Garmin was confirmed (WATCH-08, 09).
      setPolarStays(false);
      void dropPolar(userId, client).then((result) => setPolarStays(result === 'failed'));
    }
  };

  const disconnect = async () => {
    setDisconnecting(true);
    setDisconnectError(false);
    try {
      await disconnectGarmin();
      resetGarminSync();
      setJustConnected(false);
      apply({ has_credentials: false });
    } catch {
      setDisconnectError(true);
    } finally {
      setDisconnecting(false);
    }
  };

  const confirmDisconnect = () =>
    Alert.alert(
      GARMIN_COPY.disconnectTitle,
      GARMIN_COPY.disconnectMessage,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Desconectar', style: 'destructive', onPress: () => void disconnect() },
      ],
      { cancelable: true },
    );

  const muted = [typography.body, { color: colors.textMuted }];
  const alert = [typography.body, { color: colors.danger }];

  const content = () => {
    if (!state.data) {
      if (!online) return <Text style={muted}>{GARMIN_COPY.needsInternet}</Text>;
      if (!state.isError) return <ActivityIndicator color={colors.primary} accessibilityLabel="Verificando o relógio" />;
      return (
        <>
          <Text accessibilityRole="alert" style={alert}>
            {GARMIN_COPY.stateFailed}
          </Text>
          <Button label="Tentar de novo" onPress={() => void state.refetch()} />
        </>
      );
    }
    const connection = connectionOf(state.data);
    const last = lastSyncText(state.data.last_successful_sync, Math.max(now, state.dataUpdatedAt));
    return (
      <>
        <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
          {GARMIN_COPY[connection]}
        </Text>
        {connection === 'connected' ? (
          <>
            {justConnected ? <Text style={[typography.body, { color: colors.text }]}>{GARMIN_COPY.connectedNow}</Text> : null}
            <StatusMessage message={polarStays ? WATCH_COPY.otherStays('Polar') : null} tone="danger" />
            {last ? <Text style={muted}>{last}</Text> : null}
            <StatusMessage message={notice} tone="text" />
            {online ? null : <Text style={muted}>{GARMIN_COPY.needsInternet}</Text>}
            <Button
              label="Sincronizar agora"
              onPress={() => userId !== null && void syncGarmin(userId)}
              loading={sync.phase === 'syncing'}
              disabled={!online || disconnecting}
            />
            {polar.data?.is_authorized ? null : <SwitchWatch />}
            <StatusMessage message={disconnectError ? GARMIN_COPY.disconnectFailed : null} tone="danger" />
            <Button
              label="Desconectar relógio"
              variant="destructive"
              onPress={confirmDisconnect}
              loading={disconnecting}
              disabled={!online || sync.phase === 'syncing'}
            />
          </>
        ) : canSendPassword(env.apiUrl, __DEV__) ? (
          <>
            {polar.data?.is_authorized ? <WatchNotice /> : null}
            <ConnectForm onConnected={onConnected} onFailed={() => apply({})} />
          </>
        ) : (
          <Text style={muted}>{GARMIN_COPY.insecure}</Text>
        )}
      </>
    );
  };

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <StackHeader title={GARMIN_COPY.title} parent="/" backTitle="Voltar" />
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
          {content()}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
