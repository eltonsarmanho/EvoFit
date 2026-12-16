import { useRef, useState } from 'react';

import { loginFormSchema } from '@/features/auth/login-schema';
import { formatRateLimit, messages, resetMessages } from '@/features/auth/messages';
import { useCountdown } from '@/hooks/use-countdown';
import { AppApiError } from '@/services/api/errors';
import { requestPasswordReset } from '@/services/endpoints/auth';

/** The server does not limit these requests, so the app waits a minute after each accepted one (PWRESET-06). */
export const RESEND_WAIT_MS = 60_000;

type Failure = { kind: 'network' } | { kind: 'rate' } | { kind: 'generic' };

/**
 * State of the password reset request (PWRESET-03..07). A plain async call with local state (AD-002): the e-mail
 * is kept only here, never in a query, store, storage or log. The text never says whether the account exists.
 */
export function usePasswordReset(initialEmail: string) {
  const [email, setEmailState] = useState(initialEmail);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);
  const [waitEndsAt, setWaitEndsAt] = useState<number | null>(null);
  const submitting = useRef(false);

  const remaining = useCountdown(waitEndsAt);
  const waiting = remaining > 0;

  const setEmail = (value: string) => {
    setEmailState(value);
    setEmailError(null);
  };

  const send = async (): Promise<void> => {
    if (submitting.current || waiting) return;
    const parsed = loginFormSchema.shape.email.safeParse(email);
    if (!parsed.success) {
      setEmailError(messages.invalidEmail);
      return;
    }
    submitting.current = true;
    setBusy(true);
    setFailure(null);
    try {
      await requestPasswordReset(parsed.data);
      setSentTo(parsed.data);
      setWaitEndsAt(Date.now() + RESEND_WAIT_MS);
    } catch (error) {
      if (error instanceof AppApiError && error.kind === 'network') setFailure({ kind: 'network' });
      else if (error instanceof AppApiError && error.kind === 'http' && error.status === 429) {
        setFailure({ kind: 'rate' });
        setWaitEndsAt(Date.now() + (error.retryAfter ?? 60) * 1000);
      } else setFailure({ kind: 'generic' });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  let message: string | null = null;
  if (failure?.kind === 'network') message = messages.network;
  else if (failure?.kind === 'rate') message = waiting ? formatRateLimit(remaining) : null;
  else if (failure?.kind === 'generic') message = resetMessages.failed;

  return {
    email,
    setEmail,
    emailError,
    message,
    busy,
    /** The e-mail the link was asked for, or `null` while the form is open. */
    sentTo,
    /** Seconds until the request can be repeated, 0 when it can. */
    remaining,
    send,
    /** Back to the form, keeping the typed e-mail. */
    editEmail: () => setSentTo(null),
  };
}
