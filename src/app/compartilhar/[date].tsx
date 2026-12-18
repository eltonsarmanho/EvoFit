import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StackHeader } from '@/components/navigation/stack-header';
import { Button } from '@/components/ui/button';
import { StatusMessage } from '@/components/ui/status-message';
import { TextAction } from '@/components/ui/text-action';
import { StaleLabel } from '@/features/diary/components/stale-label';
import { ShareComposer } from '@/features/share/components/share-composer';
import { useShareDay, type WatchFetch } from '@/features/share/use-share-day';
import { WATCH_NOTICE } from '@/features/share/watch-search';
import { useIsOnline } from '@/features/training/connectivity';
import { useTheme } from '@/theme/use-theme';

const NOT_CONCLUDED = 'Conclua todos os exercícios para compartilhar.';

export default function ShareRoute() {
  const params = useLocalSearchParams<{ date?: string | string[] }>();
  const date = (Array.isArray(params.date) ? params.date[0] : params.date) ?? '';
  const share = useShareDay(date);
  const { colors, spacing, typography } = useTheme();
  const online = useIsOnline();

  const notice = (text: string, action?: ReactNode) => (
    <View style={[styles.fill, styles.middle, { padding: spacing.lg, gap: spacing.lg }]}>
      <Text accessibilityRole="alert" style={[typography.body, styles.centered, { color: colors.text }]}>
        {text}
      </Text>
      {action}
    </View>
  );

  let body: ReactNode;
  if (share.status === 'invalid') body = notice('Data inválida.');
  else if (share.status === 'loading') {
    body = (
      <View style={[styles.fill, styles.middle]}>
        <ActivityIndicator accessibilityLabel="Carregando treino" color={colors.primary} size="large" />
      </View>
    );
  } else if (share.status === 'error') {
    body = notice(
      online ? 'Não foi possível carregar o treino. Tente de novo.' : 'Sem conexão. Este treino ainda não está salvo no aparelho.',
      <Button label="Tentar de novo" onPress={share.retry} />,
    );
  } else if (share.status === 'ready') {
    body = (
      <ShareComposer
        data={share.data}
        initialShowName={share.showName}
        onShowNameChange={share.saveShowName}
        header={
          <>
            {share.staleSince === null ? null : <StaleLabel fetchedAt={share.staleSince} onRetry={share.retry} retryVariant="secondary" />}
            <WatchAction watch={share.watch} />
          </>
        }
      />
    );
  } else body = notice(NOT_CONCLUDED);

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <StackHeader title="Compartilhar treino" parent="/diario" />
      {body}
    </SafeAreaView>
  );
}

/** Only with a watch connected and nothing from it on this date: the watch may not have synced yet (SHARE-26). */
function WatchAction({ watch }: { watch: WatchFetch }) {
  if (!watch.available) return null;
  return (
    <View>
      <TextAction
        label={watch.fetching ? 'Buscando…' : 'Buscar dados do relógio'}
        onPress={() => void watch.fetch()}
        disabled={watch.fetching}
      />
      <StatusMessage
        message={watch.notice ? WATCH_NOTICE[watch.notice] : null}
        tone={watch.notice === 'none' ? 'text' : 'warning'}
        variant="caption"
        style={styles.centered}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  middle: { alignItems: 'center', justifyContent: 'center' },
  centered: { textAlign: 'center' },
});
