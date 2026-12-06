import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useToday } from '@/features/home/use-today';

let mockFocused = true;
// Runs the callback when the screen is focused, as the navigator does: on gaining focus, not while unfocused.
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) =>
    jest.requireActual<typeof import('react')>('react').useEffect(() => {
      if (mockFocused) callback();
    }, [callback, mockFocused]),
}));

let listeners: ((state: AppStateStatus) => void)[];
let removed: number;

beforeEach(() => {
  mockFocused = true;
  listeners = [];
  removed = 0;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    listeners.push(listener as (state: AppStateStatus) => void);
    return { remove: () => void (removed += 1) };
  });
  jest.useFakeTimers({ now: new Date(2026, 11, 9, 23, 30, 0), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const emit = (state: AppStateStatus) =>
  act(async () => {
    listeners.forEach((listener) => listener(state));
  });

describe('HOME-16: useToday follows the clock', () => {
  it('starts as the local day', async () => {
    const { result } = await renderHook(() => useToday());

    expect(result.current).toBe('2026-12-09');
  });

  it('returning to the foreground after midnight shows the new day', async () => {
    const { result } = await renderHook(() => useToday());

    jest.setSystemTime(new Date(2026, 11, 10, 0, 5, 0));
    await emit('active');

    expect(result.current).toBe('2026-12-10');
  });

  it('going to the background does not read the clock again', async () => {
    const { result } = await renderHook(() => useToday());

    jest.setSystemTime(new Date(2026, 11, 10, 0, 5, 0));
    await emit('background');

    expect(result.current).toBe('2026-12-09');
  });

  it('gaining focus on another day shows the new day, and staying unfocused does not', async () => {
    mockFocused = false;
    const { result, rerender } = await renderHook(() => useToday());
    jest.setSystemTime(new Date(2026, 11, 10, 0, 5, 0));

    await rerender({});
    expect(result.current).toBe('2026-12-09');

    mockFocused = true;
    await rerender({});
    expect(result.current).toBe('2026-12-10');
  });

  it('on the same day, returning to the foreground and gaining focus cause no extra render', async () => {
    let renders = 0;
    const { rerender } = await renderHook(() => {
      renders += 1;
      return useToday();
    });
    const before = renders;

    await emit('active');
    await emit('active');
    mockFocused = false;
    await rerender({});
    mockFocused = true;
    await rerender({});

    // the two explicit rerenders are the only renders: the unchanged day triggered none
    expect(renders - before).toBe(2);
  });

  it('stops listening to the app state on unmount', async () => {
    const { unmount } = await renderHook(() => useToday());

    await unmount();

    expect(removed).toBe(1);
  });
});
