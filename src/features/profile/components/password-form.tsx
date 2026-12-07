import { Eye, EyeOff } from 'lucide-react-native';
import { createRef, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import { FormTitle } from '@/components/ui/form-title';
import { StatusMessage } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { CancelButton } from '@/components/ui/cancel-button';
import { TextField, type TextFieldRef } from '@/components/ui/text-field';
import { PASSWORD_COPY, passwordProblem, PROFILE_COPY } from '@/features/profile/domain';
import { useIsOnline } from '@/features/training/connectivity';
import { AppApiError } from '@/services/api/errors';
import { setPassword } from '@/services/endpoints/profile';
import { minTouch } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type PasswordFormProps = {
  /** Called only after the server confirmed. */
  onChanged: () => void;
  onCancel: () => void;
  onBusyChange: (busy: boolean) => void;
};

function failureMessage(error: unknown): string {
  if (!(error instanceof AppApiError)) return PASSWORD_COPY.failed;
  if (error.kind === 'http' && error.status === 401) return PASSWORD_COPY.wrongCurrent;
  // No usable answer, a gateway one included: the server may have changed it all the same.
  const unanswered =
    error.kind === 'network' || error.kind === 'invalid_response' || error.status === 502 || error.status === 504;
  return unanswered ? PASSWORD_COPY.unconfirmed : PASSWORD_COPY.failed;
}

/**
 * The passwords live only in this component's state and travel in a plain async call, never `useMutation`:
 * nothing stores, caches or logs them (PROF-12, AD-002). Leaving the form forgets them.
 */
export function PasswordForm({ onChanged, onCancel, onBusyChange }: PasswordFormProps) {
  const { colors, spacing, typography } = useTheme();
  const online = useIsOnline();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const [nextRef] = useState(() => createRef<TextFieldRef>());
  const [repeatRef] = useState(() => createRef<TextFieldRef>());

  // Never leave a password readable in the app switcher.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') setVisible(false);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    onBusyChange(pending);
    return () => onBusyChange(false);
  }, [pending, onBusyChange]);

  const ready = current !== '' && next !== '' && repeat !== '';

  const submit = async () => {
    if (inFlight.current || !online || !ready) return;
    const problem = passwordProblem(current, next, repeat);
    setError(problem);
    if (problem) return;
    inFlight.current = true;
    setPending(true);
    try {
      await setPassword(current, next);
      setCurrent('');
      setNext('');
      setRepeat('');
      onChanged();
    } catch (failure) {
      setError(failureMessage(failure));
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  const Icon = visible ? EyeOff : Eye;
  const hidden = { secureTextEntry: !visible, autoCapitalize: 'none', autoCorrect: false, editable: !pending } as const;

  return (
    <View style={{ gap: spacing.md }}>
      <FormTitle>Trocar senha</FormTitle>
      <TextField
        {...hidden}
        label="Senha atual"
        value={current}
        onChangeText={setCurrent}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => nextRef.current?.focus()}
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Ocultar senhas' : 'Mostrar senhas'}
            onPress={() => setVisible((shown) => !shown)}
            style={styles.toggle}>
            <Icon size={20} color={colors.textMuted} />
          </Pressable>
        }
      />
      <TextField
        {...hidden}
        ref={nextRef}
        label="Nova senha"
        value={next}
        onChangeText={setNext}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => repeatRef.current?.focus()}
      />
      <TextField
        {...hidden}
        ref={repeatRef}
        label="Repita a nova senha"
        value={repeat}
        onChangeText={setRepeat}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="send"
        onSubmitEditing={() => void submit()}
      />
      <Text style={[typography.caption, { color: colors.textMuted }]}>Use pelo menos 8 caracteres.</Text>
      <StatusMessage message={error} tone="danger" />
      {online ? null : <Text style={[typography.caption, { color: colors.textMuted }]}>{PROFILE_COPY.needsInternet}</Text>}
      <Button label="Salvar nova senha" onPress={() => void submit()} loading={pending} disabled={!online || !ready} />
      <CancelButton onPress={onCancel} disabled={pending} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Minimum touch target of the platform guidelines.
  toggle: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
});
