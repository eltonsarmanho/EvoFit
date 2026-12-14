import { useEffect, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { CancelButton } from '@/components/ui/cancel-button';
import { FormTitle } from '@/components/ui/form-title';
import { StatusMessage } from '@/components/ui/status-message';
import { TextField } from '@/components/ui/text-field';
import { sessionManager } from '@/features/auth/session';
import { DELETE_COPY, PROFILE_COPY } from '@/features/profile/domain';
import { useIsOnline } from '@/features/training/connectivity';
import { signOutDiscarding } from '@/features/training/sign-out';
import { AppApiError } from '@/services/api/errors';
import { deleteAccount } from '@/services/endpoints/auth';
import { useTheme } from '@/theme/use-theme';

function failureMessage(error: unknown): string {
  if (!(error instanceof AppApiError)) return DELETE_COPY.failed;
  if (error.status === 403) return DELETE_COPY.wrongPassword;
  if (error.status === 429) return DELETE_COPY.tooMany;
  // No usable answer, a gateway one included: the server may have erased the account all the same.
  const unanswered =
    error.kind === 'network' || error.kind === 'invalid_response' || error.status === 502 || error.status === 504;
  return unanswered ? DELETE_COPY.unconfirmed : DELETE_COPY.failed;
}

/** The password lives only in this component's state and is never stored, cached or logged. */
export function DeleteAccountForm({ onCancel, onBusyChange }: { onCancel: () => void; onBusyChange: (busy: boolean) => void }) {
  const { colors, spacing, typography } = useTheme();
  const online = useIsOnline();
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    onBusyChange(pending);
    return () => onBusyChange(false);
  }, [pending, onBusyChange]);

  const ready = online && password !== '';

  const erase = async () => {
    const current = sessionManager.getCurrent();
    if (inFlight.current || !current) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      await deleteAccount(password);
      await signOutDiscarding(String(current.session.user.id));
      Alert.alert(DELETE_COPY.done, DELETE_COPY.doneDetail);
    } catch (failure) {
      setError(failureMessage(failure));
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  const confirm = () => {
    if (!ready) return;
    Alert.alert(DELETE_COPY.confirmTitle, DELETE_COPY.confirmDetail, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => void erase() },
    ]);
  };

  return (
    <View style={{ gap: spacing.md }}>
      <FormTitle>Excluir minha conta</FormTitle>
      <Text style={[typography.body, { color: colors.text }]}>{DELETE_COPY.explanation}</Text>
      <TextField
        label="Sua senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        editable={!pending}
      />
      <StatusMessage message={error} tone="danger" />
      {online ? null : <Text style={[typography.caption, { color: colors.textMuted }]}>{PROFILE_COPY.needsInternet}</Text>}
      <Button label="Excluir minha conta" variant="destructive" onPress={confirm} loading={pending} disabled={!ready} />
      <CancelButton onPress={onCancel} disabled={pending} />
    </View>
  );
}
