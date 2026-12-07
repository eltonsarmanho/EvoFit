import { Eye, EyeOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { TextField, type TextFieldRef } from '@/components/ui/text-field';
import { connectErrorMessage, GARMIN_COPY } from '@/features/garmin/domain';
import { useAnnounce } from '@/features/garmin/hooks';
import { useIsOnline } from '@/features/training/connectivity';
import { connectGarmin } from '@/services/endpoints/garmin';
import { useTheme } from '@/theme/use-theme';

export const CODE_REFUSED = 'Código não aceito. Confira o código e tente de novo.';
export const CODE_PROMPT = 'A Garmin enviou um código de verificação. Digite o código para concluir.';

/**
 * Garmin e-mail, password and verification code (GARM-02..04, 06, 07, 09). The secrets live only in this
 * component's state, never in a query, mutation, store or log (AD-002), and leave it on success or unmount.
 */
export function ConnectForm({ onConnected, onFailed }: { onConnected: () => void; onFailed?: () => void }) {
  const { colors, spacing, typography } = useTheme();
  const online = useIsOnline();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const passwordRef = useRef<TextFieldRef>(null);
  useAnnounce(needsCode ? CODE_PROMPT : null);
  useAnnounce(error);

  // Never leave the password readable in the app switcher.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') setShowPassword(false);
    });
    return () => subscription.remove();
  }, []);

  const ready = email.trim() !== '' && password !== '' && (!needsCode || code.trim() !== '');

  const submit = async () => {
    if (inFlight.current || !online || !ready) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    const sentCode = needsCode ? code.trim() : undefined;
    try {
      const outcome = await connectGarmin({ email: email.trim(), password, mfaCode: sentCode });
      if (outcome === 'mfa') {
        setNeedsCode(true);
        setCode('');
        // The server asks again when it did not accept the code.
        if (sentCode) setError(CODE_REFUSED);
        return;
      }
      setPassword('');
      setCode('');
      onConnected();
    } catch (failure) {
      setError(connectErrorMessage(failure, sentCode !== undefined));
      // The server may have connected even though the answer was lost.
      onFailed?.();
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  const Icon = showPassword ? EyeOff : Eye;

  return (
    <View style={{ gap: spacing.md }}>
      <Text style={[typography.body, { color: colors.textMuted }]}>{GARMIN_COPY.passwordNote}</Text>
      <TextField
        label="E-mail da Garmin"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        // No autofill: the system must not offer or save these as the EvoFit credentials.
        autoComplete="off"
        textContentType="none"
        returnKeyType="next"
        submitBehavior="submit"
        editable={!pending}
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Senha da Garmin"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        textContentType="none"
        returnKeyType="send"
        editable={!pending}
        onSubmitEditing={() => void submit()}
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
            onPress={() => setShowPassword((visible) => !visible)}
            style={styles.toggle}>
            <Icon size={20} color={colors.textMuted} />
          </Pressable>
        }
      />
      {needsCode ? (
        <Text accessibilityLiveRegion="polite" style={[typography.body, { color: colors.text }]}>
          {CODE_PROMPT}
        </Text>
      ) : null}
      {needsCode ? (
        <TextField
          label="Código de verificação"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          editable={!pending}
          onSubmitEditing={() => void submit()}
        />
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={[typography.body, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}
      {online ? null : <Text style={[typography.caption, { color: colors.textMuted }]}>{GARMIN_COPY.needsInternet}</Text>}
      <Button
        label={needsCode ? 'Confirmar' : 'Conectar'}
        onPress={() => void submit()}
        loading={pending}
        disabled={!online || !ready}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Minimum touch target of the platform guidelines.
  toggle: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
