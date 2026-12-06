import { timeoutManager } from '@tanstack/react-query';

type Timer = ReturnType<typeof setTimeout>;

/**
 * A query that fails with a retryable error sleeps 1 s before its next attempt, and that sleep keeps a real
 * timer alive after the test ends (clearing the client does not cancel it), which makes Jest warn that a
 * worker "failed to exit gracefully". Unref'd timers still fire while a test waits, but never hold the process.
 */
export function unrefQueryTimers(): void {
  timeoutManager.setTimeoutProvider({
    setTimeout: (callback, delay) => {
      const timer = setTimeout(callback, delay);
      timer.unref?.();
      return timer as unknown as number;
    },
    clearTimeout: (timer) => clearTimeout(timer as unknown as Timer | undefined),
    setInterval: (callback, delay) => {
      const timer = setInterval(callback, delay);
      timer.unref?.();
      return timer as unknown as number;
    },
    clearInterval: (timer) => clearInterval(timer as unknown as Timer | undefined),
  });
}
