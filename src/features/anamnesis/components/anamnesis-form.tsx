import { useQueryClient } from '@tanstack/react-query';
import { useNavigation, usePreventRemove } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Square, SquareCheck } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { StatusMessage, useAnnounce } from '@/components/ui/status-message';
import { env } from '@/config/env';
import { QuestionField } from '@/features/anamnesis/components/question-field';
import {
  CONSENT_TEXT,
  hasRedFlag,
  isVisible,
  missing,
  PARQ_CREDIT,
  PARQ_TITLE,
  payload,
  STEP_TITLES,
  steps,
} from '@/features/anamnesis/domain';
import { noticesKey } from '@/features/notices/use-notices';
import { privacyUrl } from '@/features/profile/domain';
import { useIsOnline } from '@/features/training/connectivity';
import { AppApiError } from '@/services/api/errors';
import { sendAnamnesis, type Anamnesis, type Answers } from '@/services/endpoints/student';
import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export const FORM_COPY = {
  sent: 'Enviado ao seu professor',
  seekCare: 'Você marcou um sinal de alerta. Procure um profissional de saúde antes de treinar.',
  gone: 'Este pedido não está mais disponível. Peça um novo ao seu professor.',
  failed: 'Não foi possível enviar. Suas respostas continuam aqui.',
  offline: 'Precisa de internet para enviar.',
  invalid: 'O servidor não aceitou o envio. Confira as respostas.',
};

const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

type Result = { kind: 'sent'; seekCare: boolean } | { kind: 'gone' } | null;

/**
 * The questionnaire in four steps (HFN-03). The answers live in this screen only (never stored, logged or cached) and
 * go to the server in one plain call, as the secret flows do (AD-002).
 */
export function AnamnesisForm({ data, onClose }: { data: Anamnesis; onClose: () => void }) {
  const { colors, spacing, radius, typography } = useTheme();
  const client = useQueryClient();
  const navigation = useNavigation();
  const online = useIsOnline();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [answers, setAnswers] = useState<Answers>(data.responses);
  const [step, setStep] = useState(0);
  const [pointed, setPointed] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<Result>(null);
  const all = steps(data.questions);
  const shown = all[step].filter((q) => isVisible(q, data.questions, answers));
  const last = step === STEP_TITLES.length - 1;
  const alert = hasRedFlag(answers);
  useAnnounce(alert && step === 2 ? FORM_COPY.seekCare : null);
  useAnnounce(`Passo ${step + 1} de ${STEP_TITLES.length}: ${STEP_TITLES[step]}`);

  // Leaving with answers not sent asks first (HFN-13); it covers the header, the swipe and Android's back.
  usePreventRemove(touched && result === null, ({ data: { action } }) => {
    Alert.alert('Sair sem enviar?', 'As respostas que você marcou serão perdidas.', [
      { text: 'Continuar respondendo', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => navigation.dispatch(action) },
    ]);
  });

  const go = (next: number) => {
    setStep(next);
    setPointed([]);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const forward = () => {
    const open = missing(all[step], data.questions, answers);
    setPointed(open);
    return open.length === 0;
  };

  const send = async () => {
    if (!forward()) return;
    // A required question of an earlier step can have appeared since it was left.
    const earlier = all.findIndex((list) => missing(list, data.questions, answers).length > 0);
    if (earlier >= 0) {
      go(earlier);
      setPointed(missing(all[earlier], data.questions, answers));
      return;
    }
    setSending(true);
    setProblem(null);
    try {
      const { seek_care: seekCare } = await sendAnamnesis(data.pending!.id, payload(data.questions, answers), consent);
      setResult({ kind: 'sent', seekCare });
      void client.invalidateQueries({ queryKey: noticesKey });
    } catch (error) {
      if (error instanceof AppApiError && error.status === 410) setResult({ kind: 'gone' });
      else setProblem(error instanceof AppApiError && error.status === 400 ? FORM_COPY.invalid : FORM_COPY.failed);
    } finally {
      setSending(false);
    }
  };

  if (result) {
    return (
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <StatusMessage
          message={result.kind === 'sent' ? FORM_COPY.sent : FORM_COPY.gone}
          tone={result.kind === 'sent' ? 'success' : 'warning'}
        />
        {result.kind === 'sent' && result.seekCare ? <StatusMessage message={FORM_COPY.seekCare} tone="warning" /> : null}
        <Button label="Voltar" onPress={onClose} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <View style={{ gap: spacing.xs }}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Passo {step + 1} de {STEP_TITLES.length}: {STEP_TITLES[step]}
            {data.pending ? ` · vale até ${day(data.pending.expires_at)}` : ''}
          </Text>
          <View style={[styles.track, { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill }]}>
            <View
              style={{
                width: `${((step + 1) / STEP_TITLES.length) * 100}%`,
                height: '100%',
                backgroundColor: colors.primary,
                borderRadius: radius.pill,
              }}
            />
          </View>
        </View>

        {shown.map((question, i) => (
          <View key={question.key} style={{ gap: spacing.sm }}>
            {question.section === 'parq' && shown[i - 1]?.section !== 'parq' ? (
              <View style={{ gap: spacing.xs }}>
                <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
                  {PARQ_TITLE}
                </Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>{PARQ_CREDIT}</Text>
              </View>
            ) : null}
            <QuestionField
              question={question}
              value={answers[question.key]}
              error={pointed.includes(question.key)}
              onChange={(value) => {
                setTouched(true);
                setProblem(null);
                setPointed((keys) => keys.filter((key) => key !== question.key));
                setAnswers((old) => ({ ...old, [question.key]: value }));
              }}
            />
            {question.key === 'red_flags' && alert ? (
              <Text
                style={[
                  typography.body,
                  { color: colors.text, borderColor: colors.warning, borderWidth: 2, borderRadius: radius.md, padding: spacing.md },
                ]}>
                {FORM_COPY.seekCare}
              </Text>
            ) : null}
          </View>
        ))}

        {last ? (
          <View style={{ gap: spacing.sm }}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={CONSENT_TEXT}
              accessibilityState={{ checked: consent }}
              onPress={() => {
                setTouched(true);
                setConsent(!consent);
              }}
              style={[styles.consent, { gap: spacing.md }]}>
              {consent ? <SquareCheck size={24} color={colors.link} /> : <Square size={24} color={colors.borderStrong} />}
              <Text style={[typography.body, styles.fill, { color: colors.text }]}>{CONSENT_TEXT}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="link"
              onPress={() => void WebBrowser.openBrowserAsync(privacyUrl(env.apiUrl))}
              style={styles.link}>
              <Text style={[typography.body, { color: colors.link }]}>Política de privacidade</Text>
            </Pressable>
          </View>
        ) : null}

        <StatusMessage message={problem} tone="danger" />
        {last && !online ? <StatusMessage message={FORM_COPY.offline} tone="warning" /> : null}
        {last ? (
          <Button
            label={problem ? 'Tentar de novo' : 'Enviar ao professor'}
            onPress={() => void send()}
            loading={sending}
            disabled={!consent || !online}
          />
        ) : (
          <Button label="Próximo" onPress={() => forward() && go(step + 1)} />
        )}
        {step > 0 ? <Button label="Anterior" variant="secondary" onPress={() => go(step - 1)} disabled={sending} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  track: { height: 6 },
  consent: { flexDirection: 'row', alignItems: 'flex-start', minHeight: minTouch },
  link: { minHeight: minTouch, justifyContent: 'center', alignSelf: 'flex-start' },
});
