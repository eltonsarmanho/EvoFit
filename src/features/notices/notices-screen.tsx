import { router, type Href } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StackHeader } from '@/components/navigation/stack-header';
import { Button } from '@/components/ui/button';
import { StatusMessage } from '@/components/ui/status-message';
import { useMarkRead, useNotices } from '@/features/notices/use-notices';
import { useCycleTrainings } from '@/features/training/queries';
import type { Notice } from '@/services/endpoints/student';
import { fonts, minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export const NOTICES_COPY = {
  title: 'Avisos',
  empty: 'Nenhum aviso',
  failed: 'Não foi possível ler os avisos.',
};

const day = (iso: string) => {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
};

/** The notices from the newest to the oldest; a tap marks it read and opens what it is about (HFN-19, HFN-20). */
export function NoticesScreen() {
  const { colors, spacing, typography } = useTheme();
  const notices = useNotices();
  const cycles = useCycleTrainings();
  const markRead = useMarkRead();
  const [refreshing, setRefreshing] = useState(false);

  const open = (notice: Notice) => {
    markRead(notice);
    if (notice.kind === 'anamnesis') return router.push('/questionario' as Href);
    const cycle = cycles.data?.data.find((c) => c.trainings.some((t) => t.template_id === notice.ref_id));
    router.push((cycle ? `/treinos/${cycle.cycle_id}/${notice.ref_id}` : '/treinos') as Href);
  };
  const refresh = async () => {
    setRefreshing(true);
    try {
      await notices.refetch();
    } finally {
      setRefreshing(false);
    }
  };
  const list = notices.data?.notices;

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <StackHeader title={NOTICES_COPY.title} parent="/" />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.primary} />}>
        {notices.isError ? (
          <>
            <StatusMessage message={NOTICES_COPY.failed} tone="danger" />
            <Button label="Tentar de novo" variant="secondary" onPress={() => void notices.refetch()} />
          </>
        ) : list === undefined ? (
          <ActivityIndicator accessibilityLabel="Carregando avisos" color={colors.primary} />
        ) : list.length === 0 ? (
          <Text style={[typography.body, { color: colors.textMuted }]}>{NOTICES_COPY.empty}</Text>
        ) : (
          list.map((notice) => {
            const state = notice.read ? 'Lido' : 'Não lido';
            return (
              <Pressable
                key={notice.id}
                accessibilityRole="button"
                accessibilityLabel={`${state}. ${notice.title}. ${day(notice.created_at)}`}
                onPress={() => open(notice)}
                style={[styles.row, { borderColor: colors.border, paddingVertical: spacing.sm, gap: spacing.md }]}>
                <View style={styles.fill}>
                  <Text style={[typography.body, !notice.read && styles.unread, { color: colors.text }]}>{notice.title}</Text>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>
                    {state} · {day(notice.created_at)}
                  </Text>
                </View>
                <ChevronRight size={20} color={colors.textMuted} />
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch, borderBottomWidth: StyleSheet.hairlineWidth },
  unread: { fontFamily: fonts.textSemibold },
});
