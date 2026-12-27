import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StackHeader } from '@/components/navigation/stack-header';
import { Button } from '@/components/ui/button';
import { StatusMessage } from '@/components/ui/status-message';
import { AnamnesisForm } from '@/features/anamnesis/components/anamnesis-form';
import { answerText, isVisible, stepOf } from '@/features/anamnesis/domain';
import { useAnamnesis } from '@/features/anamnesis/use-anamnesis';
import type { Anamnesis } from '@/services/endpoints/student';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export const SCREEN_COPY = {
  title: 'Formulário Saúde',
  none: 'Sem pedido do professor',
  noneHint: 'O formulário abre quando o seu professor pedir.',
  last: 'Sua última resposta',
  failed: 'Não foi possível abrir o formulário.',
};

/** The last answers, read only and without the PAR-Q (HFN-04). */
function LastAnswers({ data }: { data: Anamnesis }) {
  const { colors, spacing, typography } = useTheme();
  const rows = data.questions.filter(
    (q) => stepOf(q) !== 3 && data.responses[q.key] !== undefined && isVisible(q, data.questions, data.responses),
  );

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        {SCREEN_COPY.none}
      </Text>
      <Text style={[typography.body, { color: colors.textMuted }]}>{SCREEN_COPY.noneHint}</Text>
      {rows.length > 0 ? (
        <>
          <Text accessibilityRole="header" style={[typography.body, styles.strong, { color: colors.text }]}>
            {SCREEN_COPY.last}
          </Text>
          {rows.map((q) => (
            <View key={q.key} accessible style={{ gap: spacing.xs }}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{q.label}</Text>
              <Text style={[typography.body, { color: colors.text }]}>{answerText(q, data.responses[q.key])}</Text>
            </View>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const close = () => (router.canDismiss() ? router.back() : router.replace('/perfil'));

export function AnamnesisScreen() {
  const { colors, spacing } = useTheme();
  const anamnesis = useAnamnesis();
  // Only a read made by this screen opens the form: a copy kept in memory may carry a request already replaced.
  // The request that opened it is kept, so a later read never wipes what the student is typing.
  const [opened, setOpened] = useState<Anamnesis | null>(null);
  const read = anamnesis.isFetchedAfterMount && !anamnesis.isError ? anamnesis.data : undefined;
  if (opened === null && read?.pending) setOpened(read);

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <StackHeader title={SCREEN_COPY.title} parent="/perfil" />
      {opened ? (
        <AnamnesisForm data={opened} onClose={close} />
      ) : read ? (
        <LastAnswers data={read} />
      ) : anamnesis.isError ? (
        <View style={{ padding: spacing.lg, gap: spacing.md }}>
          <StatusMessage message={SCREEN_COPY.failed} tone="danger" />
          <Button label="Tentar de novo" variant="secondary" onPress={() => void anamnesis.refetch()} />
        </View>
      ) : (
        <ActivityIndicator accessibilityLabel="Carregando o formulário" color={colors.primary} style={{ padding: spacing.lg }} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  strong: { fontFamily: fonts.textSemibold },
});
