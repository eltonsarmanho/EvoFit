import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { HowToRead } from '@/components/ui/how-to-read';
import { StatusMessage, useAnnounce } from '@/components/ui/status-message';
import { TextField } from '@/components/ui/text-field';
import { Choice } from '@/features/free-training/components/choice';
import {
  ACTIVITY_GROUPS,
  EFFORT_WORDS,
  effortText,
  EMPTY_FORM,
  formOf,
  MAX_MINUTES,
  MAX_NOTE,
  readForm,
  type FreeForm,
} from '@/features/free-training/domain';
import { useFreeWorkout, type FreeDay } from '@/features/free-training/use-free-workout';
import { OfflineBanner } from '@/features/training/components/offline-banner';
import { StatusBadge, STATUS_LABELS } from '@/features/training/components/status-badge';
import { SAVE_ERROR } from '@/features/training/draft-store';
import { useTheme } from '@/theme/use-theme';

const HELP = [
  ...ACTIVITY_GROUPS.map((group) => `${group.name}: ${group.help}`),
  '',
  'Esforço: o quanto o treino inteiro pareceu pesado para você, de 0 (repouso) a 10 (máximo). Responda cerca de 30 minutos depois, se puder.',
].join('\n');

const REFUSED = 'O servidor recusou este registro.';

/** The free workout of a date: mark what was done, how long and how hard (FREE-05 to FREE-12). */
export function FreeWorkout({ date, day }: { date: string; day: FreeDay }) {
  const { colors } = useTheme();
  const workout = useFreeWorkout(date, day);

  if (!workout.ready) {
    return <ActivityIndicator accessibilityLabel="Carregando treino" color={colors.primary} size="large" />;
  }
  return <FreeFields key={day.scheduleId} workout={workout} />;
}

function FreeFields({ workout }: { workout: ReturnType<typeof useFreeWorkout> }) {
  const { colors, spacing, typography } = useTheme();
  const { record, status } = workout;
  const [typed, setTyped] = useState<FreeForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Until the student touches it, the form follows what is recorded.
  const form = typed ?? (record ? formOf(record) : EMPTY_FORM);
  const change = (next: Partial<FreeForm>) => {
    setError(null);
    setTyped({ ...form, ...next });
  };
  useAnnounce(status === 'not_done' ? null : STATUS_LABELS[status]);

  const read = readForm(form);
  const missing = 'missing' in read ? read.missing : null;
  const unchanged = record !== null && 'record' in read && JSON.stringify(formOf(read.record)) === JSON.stringify(formOf(record));

  const send = async () => {
    if (!('record' in read) || saving) return;
    setSaving(true);
    const saved = await workout.save(read.record);
    setSaving(false);
    // What was typed stays on screen: going back to the record here would flash the older values.
    if (!saved) setError(SAVE_ERROR);
  };

  const conclude = () => {
    // A correction changes nothing that cannot be changed again, so it asks nothing.
    if (record) return void send();
    Alert.alert(
      'Concluir o treino?',
      'O dia fica marcado como concluído e o agendamento não poderá ser removido.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Concluir', onPress: () => void send() },
      ],
      { cancelable: true },
    );
  };

  const heading = (text: string) => (
    <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
      {text}
    </Text>
  );
  const minutes = Number(form.minutes);
  const minutesWrong = form.minutes !== '' && !(Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_MINUTES);

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.lg }}>
        <OfflineBanner />
        {status === 'not_done' ? null : <StatusBadge status={status} />}
        {status === 'attention' ? (
          <View style={{ gap: spacing.md }}>
            <StatusMessage message={REFUSED} tone="danger" />
            <Button label="Tentar de novo" onPress={() => void workout.retry()} />
            <Button label="Descartar" variant="destructive" onPress={() => void workout.discard().then(() => setTyped(null))} />
          </View>
        ) : null}

        <View style={{ gap: spacing.md }}>
          {heading('O que você fez?')}
          {ACTIVITY_GROUPS.map((group) => (
            <View key={group.name} style={{ gap: spacing.sm }}>
              <Text accessibilityRole="header" style={[typography.caption, { color: colors.textMuted }]}>
                {group.name}
              </Text>
              <View style={[styles.wrap, { gap: spacing.sm }]}>
                {group.activities.map(([code, label]) => {
                  const checked = form.activities.includes(code);
                  return (
                    <Choice
                      key={code}
                      role="checkbox"
                      label={label}
                      checked={checked}
                      onPress={() =>
                        change({ activities: checked ? form.activities.filter((item) => item !== code) : [...form.activities, code] })
                      }
                    />
                  );
                })}
              </View>
            </View>
          ))}
        </View>

        <TextField
          label="Duração (minutos)"
          value={form.minutes}
          onChangeText={(minutes) => change({ minutes })}
          keyboardType="number-pad"
          maxLength={3}
          error={minutesWrong ? `Use um número de 1 a ${MAX_MINUTES}.` : null}
        />

        <View style={{ gap: spacing.sm }}>
          {heading('Esforço')}
          <View accessibilityRole="radiogroup" style={[styles.wrap, { gap: spacing.sm }]}>
            {EFFORT_WORDS.map((_, value) => (
              <Choice
                key={value}
                role="radio"
                label={String(value)}
                accessibilityLabel={effortText(value)}
                checked={form.effort === value}
                onPress={() => change({ effort: value })}
              />
            ))}
          </View>
          <Text style={[typography.body, { color: colors.text }]}>
            {form.effort === null ? 'De 0 (repouso) a 10 (máximo).' : effortText(form.effort)}
          </Text>
        </View>

        <HowToRead subject="atividades e esforço" text={HELP} />

        <TextField
          label="Observação (opcional)"
          value={form.note}
          onChangeText={(note) => change({ note })}
          maxLength={MAX_NOTE}
          multiline
        />

        <View style={{ gap: spacing.sm }}>
          {missing ? <Text style={[typography.caption, { color: colors.textMuted }]}>{missing}</Text> : null}
          <StatusMessage message={error} tone="danger" />
          <Button
            label={record ? 'Salvar correção' : 'Concluir treino'}
            onPress={conclude}
            loading={saving}
            disabled={missing !== null || unchanged}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignSelf: 'stretch' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
