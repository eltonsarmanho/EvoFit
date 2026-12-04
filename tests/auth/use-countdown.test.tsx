import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { useCountdown } from '@/features/auth/use-countdown';

const T0 = new Date('2026-12-04T12:00:00.000Z').getTime();

const addEventListener = AppState.addEventListener as unknown as jest.Mock;

/** The `change` handler the hook registered with AppState (the mock never fires by itself). */
function appStateHandler(): (state: string) => void {
  const call = [...addEventListener.mock.calls].reverse().find(([event]) => event === 'change');
  if (!call) throw new Error('the hook did not subscribe to AppState changes');
  return call[1];
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(T0);
  addEventListener.mockClear();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('countdown from the end instant (AUTH-08, AUTH-62)', () => {
  it('starts at 90 for endsAt = now + 90 s and drops one per second down to 0', async () => {
    const { result } = await renderHook(() => useCountdown(T0 + 90_000));
    expect(result.current).toBe(90);

    await advance(1000);
    expect(result.current).toBe(89);
    await advance(29_000);
    expect(result.current).toBe(60);
    await advance(59_000);
    expect(result.current).toBe(1);
    await advance(1000);
    expect(result.current).toBe(0);
  });

  it('rounds up: 90.5 s left reads 91', async () => {
    const { result } = await renderHook(() => useCountdown(T0 + 90_500));
    expect(result.current).toBe(91);
  });

  it('follows the clock, not the tick count, when ticks are late (30 s jump and a single tick)', async () => {
    const { result } = await renderHook(() => useCountdown(T0 + 90_000));

    jest.setSystemTime(T0 + 30_000); // the process was frozen; no tick ran meanwhile
    await advance(1000); // one tick fires at clock T0 + 31 s

    expect(result.current).toBe(59); // a tick counter would say 89
  });

  it('recalculates immediately when the app returns to active (45 s spent in the background)', async () => {
    const { result } = await renderHook(() => useCountdown(T0 + 90_000));
    jest.setSystemTime(T0 + 45_000); // no timer ran in the background

    await act(async () => {
      appStateHandler()('background');
    });
    expect(result.current).toBe(90); // only `active` triggers a recalculation

    await act(async () => {
      appStateHandler()('active');
    });
    expect(result.current).toBe(45);
  });

  it('restarts from a new end instant when endsAt changes', async () => {
    const { result, rerender } = await renderHook((endsAt: number | null) => useCountdown(endsAt), { initialProps: T0 + 10_000 as number | null });
    await advance(4000);
    expect(result.current).toBe(6);

    await rerender(T0 + 4000 + 60_000);
    expect(result.current).toBe(60);
    await advance(1000);
    expect(result.current).toBe(59);
  });
});

describe('timers and subscription (AUTH-59)', () => {
  it('stops at 0: returns 0 and clears the very interval it created', async () => {
    const setIntervalSpy = jest.spyOn(global, 'setInterval');
    const clearIntervalSpy = jest.spyOn(global, 'clearInterval');
    const { result } = await renderHook(() => useCountdown(T0 + 3000));

    const created = setIntervalSpy.mock.calls.findIndex(([, ms]) => ms === 1000);
    expect(created).toBeGreaterThanOrEqual(0);
    const intervalId = setIntervalSpy.mock.results[created].value;
    expect(clearIntervalSpy).not.toHaveBeenCalledWith(intervalId);

    await advance(3000);
    expect(result.current).toBe(0);
    expect(clearIntervalSpy).toHaveBeenCalledWith(intervalId);

    await advance(5000);
    expect(result.current).toBe(0); // and it stays there
  });

  it('with endsAt null returns 0 and never calls setInterval', async () => {
    const setIntervalSpy = jest.spyOn(global, 'setInterval');

    const { result } = await renderHook(() => useCountdown(null));

    expect(result.current).toBe(0);
    expect(setIntervalSpy).not.toHaveBeenCalled();
  });

  it('on unmount clears the interval and removes the AppState subscription', async () => {
    const setIntervalSpy = jest.spyOn(global, 'setInterval');
    const clearIntervalSpy = jest.spyOn(global, 'clearInterval');
    const { unmount } = await renderHook(() => useCountdown(T0 + 90_000));

    const created = setIntervalSpy.mock.calls.findIndex(([, ms]) => ms === 1000);
    const intervalId = setIntervalSpy.mock.results[created].value;
    const changeIndex = addEventListener.mock.calls.findIndex(([event]) => event === 'change');
    const subscription = addEventListener.mock.results[changeIndex].value as { remove: jest.Mock };
    expect(subscription.remove).not.toHaveBeenCalled();
    expect(clearIntervalSpy).not.toHaveBeenCalledWith(intervalId);

    await unmount();

    expect(clearIntervalSpy).toHaveBeenCalledWith(intervalId);
    expect(subscription.remove).toHaveBeenCalledTimes(1);
  });
});
