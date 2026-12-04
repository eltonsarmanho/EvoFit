import { useRef, useState } from 'react';

import { performLogin } from '@/features/auth/login-flow';
import { loginFormSchema } from '@/features/auth/login-schema';
import { formatRateLimit, messageForOutcome, messages, type LoginFailureReason } from '@/features/auth/messages';
import { sessionManager } from '@/features/auth/session';
import { useCountdown } from '@/features/auth/use-countdown';

const DEFAULT_RETRY_AFTER_SECONDS = 60;

/**
 * State and submit rules of the login form (AUTH-03..11, 13, 46, 48, 59, 62). The password lives only
 * in this component state: it never goes to a store or to `useMutation` (AD-002). Never rejects.
 */
export function useLogin() {
  const [email, setEmailState] = useState('');
  const [password, setPasswordState] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [failure, setFailure] = useState<LoginFailureReason | null>(null);
  const [lockEndsAt, setLockEndsAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false); // synchronous guard: state would lag behind a second tap in the same tick

  const remaining = useCountdown(lockEndsAt);
  const locked = remaining > 0;
  const submitDisabled = busy || locked;

  const setEmail = (value: string) => {
    setEmailState(value);
    setEmailError(null);
  };
  const setPassword = (value: string) => {
    setPasswordState(value);
    setPasswordError(null);
  };

  const submit = async (): Promise<void> => {
    if (submitting.current || locked) return;

    const parsed = loginFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      const fields = new Set(parsed.error.issues.map((issue) => issue.path[0]));
      setEmailError(fields.has('email') ? messages.invalidEmail : null);
      setPasswordError(fields.has('password') ? messages.passwordRequired : null);
      return;
    }

    submitting.current = true;
    setBusy(true);
    setEmailError(null);
    setPasswordError(null);
    setFailure(null);
    sessionManager.clearEndReason(); // a valid submit drops the "session ended" notice (AUTH-46)
    try {
      const outcome = await performLogin(parsed.data.email, parsed.data.password);
      if (outcome.ok) {
        setPasswordState('');
        return;
      }
      switch (outcome.reason) {
        case 'invalid_email':
          setEmailError(messages.invalidEmail);
          break;
        case 'rate_limited':
          setFailure(outcome.reason);
          setLockEndsAt(Date.now() + (outcome.retryAfter ?? DEFAULT_RETRY_AFTER_SECONDS) * 1000);
          break;
        default:
          setFailure(outcome.reason);
      }
      if (outcome.reason === 'invalid_credentials' || outcome.reason === 'trainer') setPasswordState('');
    } catch {
      setFailure('generic'); // performLogin never rejects; if it does, show only the fixed text
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  let message: string | null = null;
  if (failure === 'rate_limited') message = locked ? formatRateLimit(remaining) : null;
  else if (failure !== null) message = messageForOutcome({ reason: failure });

  return { email, password, setEmail, setPassword, emailError, passwordError, message, busy, submitDisabled, submit };
}
