import { useIsFocused } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';

import { EXTRA_REST_SECONDS, MAX_REST_SECONDS } from '@/features/training/domain/rest';
import { playRestSound } from '@/features/training/rest-sound';
import { useCountdown } from '@/hooks/use-countdown';

const KEEP_AWAKE_TAG = 'rest';
/** A rest that ends later than this after its planned instant (app was away) is shown without a vibration (TRAIN-50). */
const ON_TIME_MS = 2000;

/**
 * Rest countdown of an exercise (`seconds` from `parseRestSeconds`, null = no timer). The state is the end
 * instant only: the seconds left come from the clock (TRAIN-46), and nothing is stored or sent (TRAIN-51).
 * `audible` is false when the exercise is not the page in view, so its rest ends without the beep (WUI-08).
 */
export function useRestTimer(seconds: number | null, audible = true) {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const focused = useIsFocused();
  const remaining = useCountdown(endsAt);
  const running = endsAt !== null && remaining > 0;
  const finished = endsAt !== null && remaining === 0;

  const start = useCallback(() => {
    if (seconds !== null) setEndsAt(Date.now() + seconds * 1000);
  }, [seconds]);
  const skip = useCallback(() => setEndsAt(null), []);
  // Only a rest that is still counting grows, up to the limit (SETROW-31).
  const extend = useCallback(
    () =>
      setEndsAt((current) => {
        const now = Date.now();
        return current === null || current <= now ? current : Math.min(current + EXTRA_REST_SECONDS * 1000, Math.max(current, now + MAX_REST_SECONDS * 1000));
      }),
    [],
  );

  // Read at the end of a rest only, so leaving or coming back never replays it.
  const heard = useRef(false);
  useEffect(() => {
    heard.current = audible && focused;
  }, [audible, focused]);

  // One vibration per rest, and only when the end is noticed on time (TRAIN-47, TRAIN-50).
  const vibratedFor = useRef<number | null>(null);
  useEffect(() => {
    if (!finished || endsAt === null || vibratedFor.current === endsAt) return;
    vibratedFor.current = endsAt;
    if (Date.now() - endsAt > ON_TIME_MS) return;
    if (heard.current) void playRestSound();
    try {
      void Promise.resolve(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)).catch(() => undefined);
    } catch {
      // no haptic engine: the end is still shown
    }
  }, [finished, endsAt]);

  // Screen awake only while counting on the focused screen (TRAIN-49); the cleanup also covers unmount.
  const held = running && focused;
  useEffect(() => {
    if (!held) return undefined;
    void Promise.resolve(activateKeepAwakeAsync(KEEP_AWAKE_TAG)).catch(() => undefined);
    return () => {
      void Promise.resolve(deactivateKeepAwake(KEEP_AWAKE_TAG)).catch(() => undefined);
    };
  }, [held]);

  return { remaining, running, finished, start, skip, extend };
}
