import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { TextAction } from '@/components/ui/text-action';
import { useTheme } from '@/theme/use-theme';

type WorkoutDoneProps = {
  date: string;
  done: number;
  total: number;
  /** Every record was confirmed by the server. */
  saved: boolean;
  /** Goes back to the cards to correct a load. */
  onReview: () => void;
};

/** "N de M" in words: how much of the workout was done. */
function account(done: number, total: number): string {
  const left = total - done;
  if (left === 0) return total === 1 ? 'Você fez o único exercício.' : `Você fez os ${total} exercícios.`;
  const rest = left === 1 ? '1 ficou como não feito.' : `${left} ficaram como não feitos.`;
  return `Você fez ${done} de ${total} exercícios. ${rest}`;
}

/** The concluded workout, with where to go from here (UXS-13). */
export function WorkoutDone({ date, done, total, saved, onReview }: WorkoutDoneProps) {
  const { colors, spacing, radius, typography } = useTheme();

  return (
    <ScrollView contentContainerStyle={[styles.state, { paddingHorizontal: spacing.lg, gap: spacing.lg }]}>
      <View style={styles.center}>
        <View style={[styles.seal, { backgroundColor: colors.success, borderRadius: radius.pill }]}>
          <Check size={40} color={colors.onSuccess} strokeWidth={3} />
        </View>
      </View>
      <Text accessibilityRole="header" style={[typography.title, styles.text, { color: colors.text }]}>
        Treino concluído
      </Text>
      <Text style={[typography.body, styles.text, { color: colors.text }]}>{account(done, total)}</Text>
      {saved ? null : (
        <View style={styles.center}>
          <Text style={[typography.body, styles.text, { color: colors.warning }]}>Pendente de envio</Text>
          <Text style={[typography.caption, styles.text, { color: colors.textMuted }]}>Enviamos quando a conexão voltar.</Text>
        </View>
      )}
      <View style={{ gap: spacing.sm }}>
        {/* A day with nothing done cannot be shared. */}
        {done > 0 ? <Button label="Compartilhar treino" onPress={() => router.push(`/compartilhar/${date}`)} /> : null}
        <Button label="Voltar ao Início" variant="secondary" onPress={() => router.dismissTo('/')} />
        <TextAction role="button" label="Corrigir cargas" onPress={onReview} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  state: { flexGrow: 1, justifyContent: 'center' },
  center: { alignItems: 'center' },
  text: { textAlign: 'center' },
  seal: { width: 80, height: 80, alignItems: 'center', justifyContent: 'center' },
});
