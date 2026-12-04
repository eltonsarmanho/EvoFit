/**
 * In-memory fake of `expo-secure-store` for tests. Wire it with:
 *
 *   jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));
 *
 * The data, the call log and the programmed failures live on `globalThis`, outside the module
 * scope, so they survive `jest.resetModules()` (like the keychain survives an app restart).
 * Call `resetFakeSecureStore()` in `beforeEach`.
 *
 * - `failFakeSecureStore('delete', 2)` makes the next 2 `deleteItemAsync` calls reject
 *   (ops: 'get' | 'set' | 'delete'; omit the count to fail every call until reset).
 * - `fakeSecureStoreCalls('set')` lists the recorded calls (failed ones included) with the options received.
 * - `clearFakeSecureStoreCalls()` empties the call log only (data and failures stay).
 * - `peekFakeSecureStore(key)` reads the stored string, or `undefined`.
 */
export const WHEN_UNLOCKED = 5;
export const AFTER_FIRST_UNLOCK = 6;
export const AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY = 7;

export type FakeOp = 'get' | 'set' | 'delete';
export type FakeCall = { op: FakeOp; key: string; value?: string; options: unknown };

type State = {
  data: Map<string, string>;
  calls: FakeCall[];
  failures: Record<FakeOp, number>;
};

const GLOBAL_KEY = '__evofitFakeSecureStore';

function state(): State {
  const holder = globalThis as unknown as Record<string, State | undefined>;
  holder[GLOBAL_KEY] ??= {
    data: new Map(),
    calls: [],
    failures: { get: 0, set: 0, delete: 0 },
  };
  return holder[GLOBAL_KEY];
}

export function resetFakeSecureStore(): void {
  const s = state();
  s.data.clear();
  s.calls.length = 0;
  s.failures = { get: 0, set: 0, delete: 0 };
}

export function failFakeSecureStore(op: FakeOp, times: number = Infinity): void {
  state().failures[op] = times;
}

export function fakeSecureStoreCalls(op?: FakeOp): FakeCall[] {
  return state().calls.filter((call) => op === undefined || call.op === op);
}

export function clearFakeSecureStoreCalls(): void {
  state().calls.length = 0;
}

export function peekFakeSecureStore(key: string): string | undefined {
  return state().data.get(key);
}

function enter(op: FakeOp, key: string, options: unknown, value?: string): void {
  const s = state();
  s.calls.push({ op, key, value, options });
  if (s.failures[op] > 0) {
    s.failures[op] -= 1;
    throw new Error(`fake secure store: ${op} failed`);
  }
}

export async function getItemAsync(key: string, options?: unknown): Promise<string | null> {
  enter('get', key, options);
  return state().data.get(key) ?? null;
}

export async function setItemAsync(key: string, value: string, options?: unknown): Promise<void> {
  enter('set', key, options, value);
  state().data.set(key, value);
}

export async function deleteItemAsync(key: string, options?: unknown): Promise<void> {
  enter('delete', key, options);
  state().data.delete(key);
}
