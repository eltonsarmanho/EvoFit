import { useCallback } from 'react';
import { Alert } from 'react-native';

import { sessionManager } from '@/features/auth/session';
import { isOnline } from '@/features/training/connectivity';
import { getOutbox } from '@/features/training/outbox';
import { inspectBeforeSignOut, signOutDiscarding } from '@/features/training/sign-out';

const FLUSH_TIMEOUT_MS = 20_000;

function unsentTitle(count: number): string {
  return count === 1 ? '1 registro não enviado' : `${count} registros não enviados`;
}

function lossMessage(count: number): string {
  return count === 1 ? 'O 1 registro não enviado será perdido.' : `Os ${count} registros não enviados serão perdidos.`;
}

/** The existing confirmation of `mobile-auth`, unchanged (AUTH-33..35); `onConfirm` ends the session. */
function askPlainConfirmation(onConfirm: () => void): void {
  Alert.alert(
    'Sair da conta?',
    undefined,
    [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: onConfirm },
    ],
    { cancelable: true },
  );
}

/**
 * The sign-out gate (TRAIN-39..43): with records not yet on the server it asks what to do with them
 * (send now, discard, cancel); with none it asks the usual "Sair da conta?" and also erases the local data.
 * Returns `requestSignOut`, which the "Sair" button calls.
 */
export function useSignOut(): { requestSignOut: () => Promise<void> } {
  const requestSignOut = useCallback(async () => {
    const current = sessionManager.getCurrent();
    if (!current) {
      askPlainConfirmation(() => sessionManager.end('user'));
      return;
    }
    const userId = String(current.session.user.id);

    async function ask(): Promise<void> {
      let unsent: number;
      try {
        ({ unsent } = await inspectBeforeSignOut(userId));
      } catch {
        // The queue cannot be read, so nothing is known about it: end the session, erase nothing.
        askPlainConfirmation(() => sessionManager.end('user'));
        return;
      }
      if (unsent === 0) {
        askPlainConfirmation(() => void signOutDiscarding(userId));
        return;
      }
      const cancel = { text: 'Cancelar', style: 'cancel' as const };
      const discard = { text: 'Sair e descartar', style: 'destructive' as const, onPress: () => void signOutDiscarding(userId) };
      if (!isOnline()) {
        Alert.alert(unsentTitle(unsent), lossMessage(unsent), [cancel, discard], { cancelable: true });
        return;
      }
      const sendNow = {
        text: 'Tentar enviar agora',
        onPress: () => {
          void (async () => {
            try {
              await getOutbox().flushNow(FLUSH_TIMEOUT_MS);
            } catch {
              // whatever was not confirmed is counted again below
            }
            let left: number;
            try {
              ({ unsent: left } = await inspectBeforeSignOut(userId));
            } catch {
              return;
            }
            if (left === 0) await signOutDiscarding(userId);
            else await ask();
          })();
        },
      };
      Alert.alert(
        unsentTitle(unsent),
        'Envie agora ou saia e descarte o que não foi enviado.',
        [cancel, sendNow, discard],
        { cancelable: true },
      );
    }

    await ask();
  }, []);

  return { requestSignOut };
}
