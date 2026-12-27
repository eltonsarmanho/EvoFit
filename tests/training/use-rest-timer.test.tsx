import fs from 'fs';
import path from 'path';

import { act, renderHook } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { AppState } from 'react-native';

import { getLocalDb } from '@/features/training/outbox';
import { playRestSound } from '@/features/training/rest-sound';
import { useRestTimer } from '@/features/training/use-rest-timer';

let mockFocused = true;

jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }));
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/training/outbox', () => ({ getLocalDb: jest.fn() }));
jest.mock('@/features/training/rest-sound', () => ({ playRestSound: jest.fn(() => Promise.resolve()) }));

const notify = jest.mocked(Haptics.notificationAsync);
const activate = jest.mocked(activateKeepAwakeAsync);
const deactivate = jest.mocked(deactivateKeepAwake);
const addEventListener = AppState.addEventListener as unknown as jest.Mock;

const T0 = new Date('2026-12-04T12:00:00.000Z').getTime();

/** The `change` handler the countdown registered with AppState (the mock never fires by itself). */
function appStateHandler(): (state: string) => void {
  const call = [...addEventListener.mock.calls].reverse().find(([event]) => event === 'change');
  if (!call) throw new Error('no AppState subscription');
  return call[1];
}
const advance = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const start = async (hook: Awaited<ReturnType<typeof setup>>) => act(async () => { hook.result.current.start(); });
async function setup(seconds: number | null = 45) {
  return renderHook((props: { seconds: number | null }) => useRestTimer(props.seconds), { initialProps: { seconds } });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(T0);
  mockFocused = true;
  notify.mockClear();
  notify.mockResolvedValue(undefined);
  activate.mockClear();
  deactivate.mockClear();
  addEventListener.mockClear();
});
afterEach(() => jest.useRealTimers());

describe('SETROW-31: extend', () => {
  it('adds 15 seconds to the end of a rest that is counting', async () => {
    const hook = await setup(45);
    await start(hook);
    await advance(10000);

    await act(async () => hook.result.current.extend());

    expect(hook.result.current.remaining).toBe(50);
  });

  it('does nothing before a rest starts and after it ends', async () => {
    const hook = await setup(45);
    await act(async () => hook.result.current.extend());
    expect(hook.result.current).toMatchObject({ remaining: 0, running: false, finished: false });

    await start(hook);
    await advance(46000);
    await act(async () => hook.result.current.extend());
    expect(hook.result.current).toMatchObject({ remaining: 0, running: false, finished: true });
  });

  it('never leaves more than 10 minutes', async () => {
    const hook = await setup(590);
    await start(hook);

    await act(async () => hook.result.current.extend());
    expect(hook.result.current.remaining).toBe(600);
    await act(async () => hook.result.current.extend());
    expect(hook.result.current.remaining).toBe(600);
  });

  it('vibrates once, at the new end', async () => {
    const hook = await setup(45);
    await start(hook);
    await advance(40000);
    await act(async () => hook.result.current.extend());
    await advance(5000);
    expect(notify).not.toHaveBeenCalled();

    await advance(15000);

    expect(notify).toHaveBeenCalledTimes(1);
  });
});

describe('TRAIN-45, TRAIN-46: counting', () => {
  it('is idle until start()', async () => {
    const hook = await setup(45);

    expect(hook.result.current).toMatchObject({ remaining: 0, running: false, finished: false });
  });

  it('start() sets the end instant and the seconds left come from the clock', async () => {
    const hook = await setup(45);

    await start(hook);

    expect(hook.result.current).toMatchObject({ remaining: 45, running: true, finished: false });
    await advance(1000);
    expect(hook.result.current.remaining).toBe(44);
  });

  it('is derived from the clock, not from ticks: a jump in time shows up on the next read', async () => {
    const hook = await setup(45);
    await start(hook);

    await act(async () => {
      jest.setSystemTime(T0 + 30_000);
      appStateHandler()('active');
    });

    expect(hook.result.current.remaining).toBe(15);
  });

  it('without a rest time (null) start() does nothing', async () => {
    const hook = await setup(null);

    await start(hook);

    expect(hook.result.current).toMatchObject({ remaining: 0, running: false, finished: false });
    expect(activate).not.toHaveBeenCalled();
  });
});

describe('TRAIN-47: the end', () => {
  it('on time: finishes and vibrates exactly once', async () => {
    const hook = await setup(3);
    await start(hook);

    await advance(3000);

    expect(hook.result.current).toMatchObject({ remaining: 0, running: false, finished: true });
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('success');
    await advance(5000);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('a vibration that fails does not stop the timer from finishing', async () => {
    notify.mockRejectedValue(new Error('no haptics'));
    const hook = await setup(2);
    await start(hook);

    await advance(2000);

    expect(hook.result.current.finished).toBe(true);
  });

  it('starting again clears the finished state and counts anew', async () => {
    const hook = await setup(2);
    await start(hook);
    await advance(2000);

    await start(hook);

    expect(hook.result.current).toMatchObject({ remaining: 2, running: true, finished: false });
  });
});

describe('TRAIN-50: back to the foreground after the end', () => {
  it('shows finished without vibrating when the end passed more than 2 s ago', async () => {
    const hook = await setup(45);
    await start(hook);

    await act(async () => {
      jest.setSystemTime(T0 + 45_000 + 10_000); // the app was in the background, no tick ran
      appStateHandler()('active');
    });

    expect(hook.result.current).toMatchObject({ remaining: 0, running: false, finished: true });
    expect(notify).not.toHaveBeenCalled();
  });

  it('TRAIN-50: still vibrates when the end is noticed exactly 2 s late ("até 2 s")', async () => {
    const hook = await setup(45);
    await start(hook);

    await act(async () => {
      jest.setSystemTime(T0 + 45_000 + 2000);
      appStateHandler()('active');
    });

    expect(hook.result.current.finished).toBe(true);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('TRAIN-50: does not vibrate when the end is noticed 2.001 s late', async () => {
    const hook = await setup(45);
    await start(hook);

    await act(async () => {
      jest.setSystemTime(T0 + 45_000 + 2001);
      appStateHandler()('active');
    });

    expect(hook.result.current.finished).toBe(true);
    expect(notify).not.toHaveBeenCalled();
  });

  it('still vibrates when the end is noticed less than 2 s late', async () => {
    const hook = await setup(45);
    await start(hook);

    await act(async () => {
      jest.setSystemTime(T0 + 45_000 + 1500);
      appStateHandler()('active');
    });

    expect(hook.result.current.finished).toBe(true);
    expect(notify).toHaveBeenCalledTimes(1);
  });
});

describe('TRAIN-48: skip', () => {
  it('ends the count without vibrating, even after the planned end', async () => {
    const hook = await setup(5);
    await start(hook);
    await advance(2000);

    await act(async () => { hook.result.current.skip(); });

    expect(hook.result.current).toMatchObject({ running: false, finished: false, remaining: 0 });
    await advance(10_000);
    expect(notify).not.toHaveBeenCalled();
    expect(hook.result.current.finished).toBe(false);
  });
});

describe('TRAIN-49: screen kept awake', () => {
  it('is held with the "rest" tag while counting on a focused screen', async () => {
    const hook = await setup(45);
    expect(activate).not.toHaveBeenCalled();

    await start(hook);

    expect(activate).toHaveBeenCalledWith('rest');
    expect(deactivate).not.toHaveBeenCalled();
  });

  it('is released when the rest ends', async () => {
    const hook = await setup(2);
    await start(hook);

    await advance(2000);

    expect(deactivate).toHaveBeenCalledWith('rest');
  });

  it('is released when the rest is skipped', async () => {
    const hook = await setup(45);
    await start(hook);

    await act(async () => { hook.result.current.skip(); });

    expect(deactivate).toHaveBeenCalledWith('rest');
  });

  it('is released when the screen loses focus, and not held at all while unfocused', async () => {
    const hook = await setup(45);
    await start(hook);
    deactivate.mockClear();

    mockFocused = false;
    await hook.rerender({ seconds: 45 });
    expect(deactivate).toHaveBeenCalledWith('rest');

    activate.mockClear();
    mockFocused = true;
    await hook.rerender({ seconds: 45 });
    expect(activate).toHaveBeenCalledWith('rest');
  });

  it('is not held when the rest starts on an unfocused screen', async () => {
    mockFocused = false;
    const hook = await setup(45);

    await start(hook);

    expect(activate).not.toHaveBeenCalled();
  });

  it('is released when the component unmounts', async () => {
    const hook = await setup(45);
    await start(hook);
    deactivate.mockClear();

    await hook.unmount();

    expect(deactivate).toHaveBeenCalledWith('rest');
  });

  it('a keep-awake failure does not break the timer', async () => {
    activate.mockRejectedValueOnce(new Error('unavailable'));
    const hook = await setup(45);

    await start(hook);

    expect(hook.result.current.running).toBe(true);
  });
});

describe('TRAIN-51: nothing is stored or sent', () => {
  it('never touches the local database', async () => {
    const hook = await setup(2);
    await start(hook);
    await advance(2000);

    expect(getLocalDb).not.toHaveBeenCalled();
  });

  it('the source imports no repository, queue or endpoint', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/use-rest-timer.ts'), 'utf8');

    expect(source).not.toMatch(/local-store|outbox|endpoints|draft-store|services\/api/);
  });
});

describe('WUI-07, WUI-08: the beep', () => {
  const beep = jest.mocked(playRestSound);
  beforeEach(() => beep.mockClear());

  it('plays once, with the vibration, when the rest ends on time', async () => {
    const hook = await setup(45);
    await start(hook);

    await advance(45000);
    await advance(5000);

    expect(beep).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('does not play after "Pular"', async () => {
    const hook = await setup(45);
    await start(hook);

    await act(async () => hook.result.current.skip());
    await advance(60000);

    expect(beep).not.toHaveBeenCalled();
  });

  it('does not play when the end is noticed more than 2 s late', async () => {
    const hook = await setup(45);
    await start(hook);

    await act(async () => {
      jest.setSystemTime(T0 + 60_000);
      appStateHandler()('active');
    });

    expect(beep).not.toHaveBeenCalled();
  });

  it('does not play for an exercise that is not in view', async () => {
    const hook = await renderHook(() => useRestTimer(45, false));
    await act(async () => hook.result.current.start());

    await advance(45000);

    expect(beep).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('does not play when the workout screen lost focus', async () => {
    mockFocused = false;
    const hook = await setup(45);
    await start(hook);

    await advance(45000);

    expect(beep).not.toHaveBeenCalled();
  });
});
