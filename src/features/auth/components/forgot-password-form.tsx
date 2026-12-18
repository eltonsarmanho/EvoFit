import { router, useLocalSearchParams } from 'expo-router';
import { Mail, MailCheck } from 'lucide-react-native';
import { Fragment } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StackHeader } from '@/components/navigation/stack-header';
import { Button } from '@/components/ui/button';
import { FormTitle } from '@/components/ui/form-title';
import { StatusMessage } from '@/components/ui/status-message';
import { TextAction } from '@/components/ui/text-action';
import { TextField } from '@/components/ui/text-field';
import { formatResendWait, resetMessages } from '@/features/auth/messages';
import { usePasswordReset } from '@/features/auth/use-password-reset';
import { useIsOnline } from '@/features/training/connectivity';
import { useTheme } from '@/theme/use-theme';

/** "Redefinir senha": asks for the e-mail and has the server send the link (PWRESET-02..09). */
export function ForgotPasswordForm() {
  const { colors, spacing, radius, typography } = useTheme();
  const params = useLocalSearchParams<{ email?: string }>();
  const online = useIsOnline();
  const reset = usePasswordReset(typeof params.email === 'string' ? params.email : '');
  const waiting = reset.remaining > 0;
  const sent = reset.sentTo !== null;

  const mark = (Icon: typeof Mail) => (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.mark, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
      <Icon size={28} color={colors.link} />
    </View>
  );

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <StackHeader title="Redefinir senha" parent="/login" backTitle="Voltar" />
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.xl, gap: spacing.lg }}>
          {sent ? (
            <Fragment key="sent">
              {mark(MailCheck)}
              <FormTitle>{resetMessages.sentTitle}</FormTitle>
              <StatusMessage message={resetMessages.sent} tone="success" />
              <Text style={[typography.body, { color: colors.textMuted }]}>Enviado para {reset.sentTo}</Text>
              <View style={{ gap: spacing.sm }}>
                {resetMessages.steps.map((step, index) => (
                  <Text key={step} style={[typography.body, { color: colors.text }]}>
                    {index + 1}. {step}
                  </Text>
                ))}
              </View>
              <StatusMessage message={reset.message} tone="danger" />
              {online ? null : <Text style={[typography.body, { color: colors.textMuted }]}>{resetMessages.needsInternet}</Text>}
              <Button label={resetMessages.backToLogin} onPress={() => router.dismissTo('/login')} />
              <TextAction
                label={waiting ? formatResendWait(reset.remaining) : resetMessages.resend}
                disabled={waiting || reset.busy || !online}
                onPress={() => void reset.send()}
              />
              <TextAction label={resetMessages.otherEmail} onPress={reset.editEmail} />
            </Fragment>
          ) : (
            <Fragment key="form">
              {mark(Mail)}
              <FormTitle>{resetMessages.title}</FormTitle>
              <Text style={[typography.body, { color: colors.textMuted }]}>{resetMessages.intro}</Text>
              <TextField
                label="E-mail"
                value={reset.email}
                onChangeText={reset.setEmail}
                error={reset.emailError}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="send"
                editable={!reset.busy}
                onSubmitEditing={() => void reset.send()}
              />
              <StatusMessage message={reset.message} tone="danger" />
              {online ? null : <Text style={[typography.body, { color: colors.textMuted }]}>{resetMessages.needsInternet}</Text>}
              <Button label={waiting ? formatResendWait(reset.remaining) : resetMessages.send} onPress={() => void reset.send()} loading={reset.busy} disabled={!online || waiting} />
            </Fragment>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  mark: { width: 56, height: 56, borderWidth: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
