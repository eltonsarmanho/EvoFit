import * as fs from 'fs';
import * as path from 'path';

import { secureSessionStorage } from '@/services/session/secure-session-store';
import {
  SessionStorageError,
  createSessionManager,
  type SessionEffects,
  type SessionState,
} from '@/services/session/session-manager';

import { failFakeSecureStore, resetFakeSecureStore } from '../support/fake-secure-store';
import { createMemorySessionStorage } from '../support/memory-session-storage';

jest.mock('expo-secure-store', () => jest.requireActual('../support/fake-secure-store'));

const user = { id: 7, name: 'Ana Souza', email: 'ana@example.com', admin: false, super_admin: false };
const session = { accessToken: 'aaa.bbb.ccc', refreshToken: 'refresh-1', user };
const otherUser = { id: 8, name: 'Bia Lima', email: 'bia@example.com', admin: false, super_admin: false };
const tokensB = { accessToken: 'ddd.eee.fff', refreshToken: 'refresh-B' };

/** Lets every pending promise continuation run (no timers involved). */
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

function setup(options: Parameters<typeof createMemorySessionStorage>[0] = {}) {
  const storage = createMemorySessionStorage(options);
  const effects: SessionEffects = { revoke: jest.fn(), resetCache: jest.fn() };
  const manager = createSessionManager({ storage, effects });
  return { storage, effects, manager };
}

describe('initial state (AUTH-15)', () => {
  it('starts restoring, without session, generation 0 and no end reason', () => {
    const { manager } = setup();
    expect(manager.store.getState()).toEqual({
      status: 'restoring',
      session: null,
      generation: 0,
      endReason: null,
    });
    expect(manager.getCurrent()).toBeNull();
  });
});

describe('restore (AUTH-16, AUTH-17)', () => {
  it('loads a valid stored session into memory without any network call', async () => {
    const fetchSpy = jest.fn();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchSpy as never;
    try {
      const { manager, storage } = setup({ stored: session });
      await manager.restore();
      expect(manager.store.getState()).toEqual({
        status: 'authenticated',
        session,
        generation: 0,
        endReason: null,
      });
      expect(storage.attempts.erase).toBe(0);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('does not depend on the HTTP layer', () => {
    const source = fs.readFileSync(
      path.join(__dirname, '..', '..', 'src', 'services', 'session', 'session-manager.ts'),
      'utf8',
    );
    expect(source).not.toMatch(/from\s+['"][^'"]*(axios|services\/api|services\/endpoints)[^'"]*['"]/);
  });

  it.each([
    ['no item', null],
    ['an empty item', ''],
    ['a malformed item', '{not json'],
    ['an incomplete item', JSON.stringify({ accessToken: 'aaa.bbb.ccc' })],
    ['an item with a malformed access token', JSON.stringify({ ...session, accessToken: 'aaa.bbb' })],
  ])('goes anonymous and erases the item for %s', async (_label, stored) => {
    const { manager, storage } = setup({ stored });
    await manager.restore();
    expect(manager.store.getState()).toEqual({
      status: 'anonymous',
      session: null,
      generation: 0,
      endReason: null,
    });
    expect(storage.attempts.erase).toBe(1);
    expect(storage.stored()).toBeNull();
  });

  it('goes anonymous and erases the item when reading fails', async () => {
    const { manager, storage } = setup({ stored: session });
    storage.failNext('load');
    await manager.restore();
    expect(manager.store.getState().status).toBe('anonymous');
    expect(storage.attempts.erase).toBe(1);
    expect(storage.stored()).toBeNull();
  });

  it.each([['rejects', 'reject'] as const, ['resolves false', 'false'] as const])(
    'ignores an erase that %s and never stays in restoring',
    async (_label, mode) => {
      const { manager, storage } = setup({ stored: '' });
      storage.failNext('erase', 1, mode);
      await expect(manager.restore()).resolves.toBeUndefined();
      expect(manager.store.getState().status).toBe('anonymous');
    },
  );
});

describe('signIn (AUTH-06, AUTH-49)', () => {
  async function anonymous(options: Parameters<typeof setup>[0] = {}) {
    const ctx = setup(options);
    await ctx.manager.restore();
    return ctx;
  }

  it('writes the item before switching to authenticated, raises generation and clears endReason', async () => {
    const { manager, storage } = await anonymous();
    const seenStored: (string | null)[] = [];
    manager.store.subscribe((state: SessionState) => {
      if (state.status === 'authenticated') seenStored.push(storage.stored());
    });

    await manager.signIn(user, { accessToken: session.accessToken, refreshToken: session.refreshToken });

    expect(seenStored).toEqual([JSON.stringify(session)]);
    expect(manager.store.getState()).toEqual({
      status: 'authenticated',
      session,
      generation: 1,
      endReason: null,
    });
    expect(storage.log.filter((entry) => entry.op === 'save')).toHaveLength(1);
  });

  it('rejects in any state other than anonymous, changing nothing', async () => {
    const restoring = setup();
    await expect(restoring.manager.signIn(user, tokensB)).rejects.toThrow();
    expect(restoring.manager.store.getState().status).toBe('restoring');
    expect(restoring.storage.attempts.save).toBe(0);

    const { manager, storage } = await anonymous({ stored: session });
    expect(manager.store.getState().status).toBe('authenticated');
    const before = manager.store.getState();
    await expect(manager.signIn(otherUser, tokensB)).rejects.toThrow();
    expect(manager.store.getState()).toBe(before);
    expect(storage.attempts.save).toBe(0);
    expect(storage.stored()).toBe(JSON.stringify(session));
  });

  it('rejects when called while restoring, even if the restore ends anonymous afterwards', async () => {
    const { manager, storage } = setup();
    const releaseLoad = storage.holdNext('load');
    const restoring = manager.restore();
    const outcome = manager.signIn(user, tokensB).catch((e: unknown) => e);
    releaseLoad();
    await restoring;
    await expect(outcome).resolves.toBeInstanceOf(Error);
    expect(manager.store.getState().status).toBe('anonymous');
    expect(manager.store.getState().generation).toBe(0);
    expect(storage.attempts.save).toBe(0);
  });

  it('on a failed write erases the item, throws SessionStorageError and stays anonymous (AUTH-49)', async () => {
    const { manager, storage } = await anonymous();
    storage.failNext('save');
    const error = await manager.signIn(user, tokensB).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SessionStorageError);
    expect(manager.store.getState()).toEqual({ status: 'anonymous', session: null, generation: 0, endReason: null });
    expect(manager.getCurrent()).toBeNull();
    expect(storage.attempts.erase).toBe(2); // one from restore (no item), one after the failed write
    expect(storage.stored()).toBeNull();
  });

  it('keeps passwords out of the state and the stored item (AUTH-06)', async () => {
    const { manager, storage } = await anonymous();
    expect(manager.signIn.length).toBe(2);
    await manager.signIn(user, tokensB);
    const stored = JSON.parse(storage.stored() as string) as Record<string, unknown>;
    expect(Object.keys(stored).sort()).toEqual(['accessToken', 'refreshToken', 'user']);
    expect(JSON.stringify(manager.store.getState()).toLowerCase()).not.toContain('password');
    expect(JSON.stringify(stored).toLowerCase()).not.toContain('password');
  });
});

describe('getCurrent', () => {
  it('returns {generation, session} when authenticated and null otherwise', async () => {
    const { manager } = setup({ stored: session });
    expect(manager.getCurrent()).toBeNull();
    await manager.restore();
    expect(manager.getCurrent()).toEqual({ generation: 0, session });

    const anonymousCtx = setup();
    await anonymousCtx.manager.restore();
    expect(anonymousCtx.manager.getCurrent()).toBeNull();
  });
});

describe('single storage queue (AUTH-23)', () => {
  it('makes signIn wait for a pending erase before its own save', async () => {
    const { manager, storage } = setup({ stored: '{not json' });
    const releaseErase = storage.holdNext('erase');
    const restoring = manager.restore();
    await flush();
    expect(manager.store.getState().status).toBe('anonymous');

    const signingIn = manager.signIn(user, { accessToken: session.accessToken, refreshToken: session.refreshToken });
    await flush();
    expect(storage.attempts.save).toBe(0);

    releaseErase();
    await restoring;
    await signingIn;
    expect(storage.log.map((entry) => entry.op)).toEqual(['erase', 'save']);
    expect(storage.stored()).toBe(JSON.stringify(session));
    expect(manager.store.getState().status).toBe('authenticated');
  });

  it('re-reads the state when a queued signIn runs and drops it if another sign-in already won', async () => {
    const { manager, storage } = setup();
    await manager.restore();
    const releaseSave = storage.holdNext('save');

    const first = manager.signIn(user, { accessToken: session.accessToken, refreshToken: session.refreshToken });
    const second = manager.signIn(otherUser, tokensB);
    const secondOutcome = second.catch((e: unknown) => e);
    releaseSave();
    await first;

    await expect(secondOutcome).resolves.toBeInstanceOf(Error);
    expect(storage.log.filter((entry) => entry.op === 'save')).toHaveLength(1);
    expect(manager.getCurrent()).toEqual({ generation: 1, session });
    expect(storage.stored()).toBe(JSON.stringify(session));
  });
});

describe('end (AUTH-36, AUTH-37, AUTH-61)', () => {
  async function authenticated(options: Parameters<typeof setup>[0] = { stored: session }) {
    const ctx = setup(options);
    await ctx.manager.restore();
    return ctx;
  }

  it('switches state and clears the cache synchronously, then erases the item afterwards', async () => {
    const { manager, storage, effects } = await authenticated();
    const releaseErase = storage.holdNext('erase');
    let stateSeenByResetCache: SessionState | undefined;
    (effects.resetCache as jest.Mock).mockImplementation(() => {
      stateSeenByResetCache = manager.store.getState();
    });

    manager.end('user');

    expect(manager.getCurrent()).toBeNull();
    expect(manager.store.getState()).toEqual({
      status: 'anonymous',
      session: null,
      generation: 1,
      endReason: 'user',
    });
    expect(effects.resetCache).toHaveBeenCalledTimes(1);
    expect(stateSeenByResetCache).toMatchObject({ status: 'anonymous', generation: 1, session: null });
    expect(storage.stored()).toBe(JSON.stringify(session));

    releaseErase();
    await flush();
    expect(storage.stored()).toBeNull();
  });

  it('revokes the refresh token of the ended session once for user and for trainer', async () => {
    const userCtx = await authenticated();
    userCtx.manager.end('user');
    expect(userCtx.effects.revoke).toHaveBeenCalledTimes(1);
    expect(userCtx.effects.revoke).toHaveBeenCalledWith('refresh-1');

    const trainerCtx = await authenticated();
    trainerCtx.manager.end('trainer');
    expect(trainerCtx.effects.revoke).toHaveBeenCalledTimes(1);
    expect(trainerCtx.effects.revoke).toHaveBeenCalledWith('refresh-1');
  });

  it('does not revoke for expired', async () => {
    const { manager, effects } = await authenticated();
    manager.end('expired');
    expect(effects.revoke).not.toHaveBeenCalled();
    expect(effects.resetCache).toHaveBeenCalledTimes(1);
    expect(manager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'expired' });
  });

  it('ends the current session when no generation is given', async () => {
    const { manager } = await authenticated();
    manager.end('user');
    expect(manager.store.getState().status).toBe('anonymous');
  });

  it('ends the session when the given generation is the current one', async () => {
    const { manager } = await authenticated();
    manager.end('expired', manager.getCurrent()?.generation);
    expect(manager.store.getState()).toMatchObject({ status: 'anonymous', generation: 1, endReason: 'expired' });
  });

  it('does nothing outside authenticated: restoring, anonymous and a second consecutive call (AUTH-60)', async () => {
    const restoring = setup({ stored: session });
    restoring.manager.end('user');
    expect(restoring.manager.store.getState()).toMatchObject({ status: 'restoring', generation: 0, endReason: null });
    expect(restoring.effects.resetCache).not.toHaveBeenCalled();
    expect(restoring.effects.revoke).not.toHaveBeenCalled();

    const anonymous = setup();
    await anonymous.manager.restore();
    anonymous.manager.end('user');
    expect(anonymous.manager.store.getState()).toMatchObject({ status: 'anonymous', generation: 0, endReason: null });
    expect(anonymous.effects.resetCache).not.toHaveBeenCalled();

    const twice = await authenticated();
    twice.manager.end('expired');
    twice.manager.end('user');
    expect(twice.manager.store.getState()).toMatchObject({ generation: 1, endReason: 'expired' });
    expect(twice.effects.resetCache).toHaveBeenCalledTimes(1);
    expect(twice.effects.revoke).not.toHaveBeenCalled();
  });

  it('ignores a stale generation: the replacing session B is untouched (AUTH-50, AUTH-60)', async () => {
    const { manager, storage, effects } = await authenticated();
    const generationA = manager.getCurrent()?.generation as number;
    manager.end('user');
    await manager.signIn(otherUser, tokensB);
    const sessionB = { ...tokensB, user: otherUser };
    const attemptsBefore = { ...storage.attempts };
    (effects.resetCache as jest.Mock).mockClear();
    (effects.revoke as jest.Mock).mockClear();

    manager.end('expired', generationA);
    await flush();

    expect(manager.store.getState()).toEqual({ status: 'authenticated', session: sessionB, generation: 2, endReason: null });
    expect(effects.resetCache).not.toHaveBeenCalled();
    expect(effects.revoke).not.toHaveBeenCalled();
    expect(storage.attempts).toEqual(attemptsBefore);
    expect(storage.stored()).toBe(JSON.stringify(sessionB));
  });

  it('ignores a stale generation when no session exists any more', async () => {
    const { manager, effects } = await authenticated();
    manager.end('user');
    (effects.resetCache as jest.Mock).mockClear();
    manager.end('expired', 0);
    expect(manager.store.getState()).toMatchObject({ generation: 1, endReason: 'user' });
    expect(effects.resetCache).not.toHaveBeenCalled();
  });

  it.each([
    ['rejects', 'reject'] as const,
    ['resolves false', 'false'] as const,
  ])('does not throw or retry when the erase %s: memory is already cleared (AUTH-54)', async (_label, mode) => {
    const { manager, storage } = await authenticated();
    storage.failNext('erase', 1, mode);
    expect(() => manager.end('user')).not.toThrow();
    await flush();
    expect(manager.getCurrent()).toBeNull();
    expect(manager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'user' });
    expect(storage.attempts.erase).toBe(1);
  });

  it('leaves a new manager anonymous after end even when every removal fails, using the real store (AUTH-54)', async () => {
    resetFakeSecureStore();
    await secureSessionStorage.save(session);
    const manager = createSessionManager({ storage: secureSessionStorage, effects: { revoke: jest.fn(), resetCache: jest.fn() } });
    await manager.restore();
    expect(manager.store.getState().status).toBe('authenticated');

    failFakeSecureStore('delete');
    manager.end('expired');
    await flush();

    const next = createSessionManager({ storage: secureSessionStorage, effects: { revoke: jest.fn(), resetCache: jest.fn() } });
    await next.restore();
    expect(next.store.getState()).toMatchObject({ status: 'anonymous', session: null });
  });

  it('end then signIn with a held erase finishes with the new account stored (AUTH-61)', async () => {
    const { manager, storage, effects } = await authenticated();
    const releaseErase = storage.holdNext('erase');
    manager.end('user');
    const signingIn = manager.signIn(otherUser, tokensB);
    await flush();
    expect(storage.stored()).toBe(JSON.stringify(session));

    releaseErase();
    await signingIn;
    const sessionB = { ...tokensB, user: otherUser };
    expect(storage.log.map((entry) => entry.op)).toEqual(['erase', 'save']);
    expect(storage.stored()).toBe(JSON.stringify(sessionB));

    const reopened = createSessionManager({ storage, effects });
    await reopened.restore();
    expect(reopened.store.getState()).toMatchObject({ status: 'authenticated', session: sessionB });
  });

  it.each([
    ['rejects', 'reject'] as const,
    ['resolves false', 'false'] as const,
  ])('end then signIn with an erase that %s still stores the new account', async (_label, mode) => {
    const { manager, storage, effects } = await authenticated();
    storage.failNext('erase', 1, mode);
    manager.end('user');
    await manager.signIn(otherUser, tokensB);
    const sessionB = { ...tokensB, user: otherUser };
    expect(storage.stored()).toBe(JSON.stringify(sessionB));

    const reopened = createSessionManager({ storage, effects });
    await reopened.restore();
    expect(reopened.store.getState()).toMatchObject({ status: 'authenticated', session: sessionB });
  });

  it('keeps storage coherent with the final state after end, signIn and a second end in quick succession', async () => {
    const { manager, storage, effects } = await authenticated();
    const releaseErase = storage.holdNext('erase');
    manager.end('user');
    const signingIn = manager.signIn(otherUser, tokensB);
    manager.end('expired'); // anonymous at this instant: must be a no-op
    releaseErase();
    await signingIn;
    await flush();
    const sessionB = { ...tokensB, user: otherUser };
    expect(manager.store.getState()).toMatchObject({ status: 'authenticated', session: sessionB, generation: 2 });
    expect(storage.stored()).toBe(JSON.stringify(sessionB));

    manager.end('user');
    await flush();
    expect(manager.store.getState()).toMatchObject({ status: 'anonymous', generation: 3, endReason: 'user' });
    expect(storage.stored()).toBeNull();
    const reopened = createSessionManager({ storage, effects });
    await reopened.restore();
    expect(reopened.store.getState().status).toBe('anonymous');
  });
});

describe('endReason (AUTH-38, AUTH-45, AUTH-46, AUTH-47)', () => {
  it('lives only in memory: a new manager over the same storage starts with endReason null', async () => {
    const { manager, storage, effects } = setup({ stored: session });
    await manager.restore();
    manager.end('expired');
    await flush();
    expect(manager.store.getState().endReason).toBe('expired');

    const reopened = createSessionManager({ storage, effects });
    expect(reopened.store.getState().endReason).toBeNull();
    await reopened.restore();
    expect(reopened.store.getState()).toMatchObject({ status: 'anonymous', endReason: null });
  });

  it('is cleared by clearEndReason and by signIn', async () => {
    const { manager } = setup({ stored: session });
    await manager.restore();
    manager.end('trainer');
    expect(manager.store.getState().endReason).toBe('trainer');

    manager.clearEndReason();
    expect(manager.store.getState()).toMatchObject({ status: 'anonymous', endReason: null, generation: 1 });

    manager.end('expired'); // no-op while anonymous
    expect(manager.store.getState().endReason).toBeNull();

    const other = setup({ stored: session });
    await other.manager.restore();
    other.manager.end('expired');
    expect(other.manager.store.getState().endReason).toBe('expired');
    await other.manager.signIn(otherUser, tokensB);
    expect(other.manager.store.getState().endReason).toBeNull();
  });
});

describe('failing effects', () => {
  it('still switches state and erases the item when revoke and resetCache throw', async () => {
    const { manager, storage, effects } = setup({ stored: session });
    await manager.restore();
    (effects.revoke as jest.Mock).mockImplementation(() => {
      throw new Error('revoke boom');
    });
    (effects.resetCache as jest.Mock).mockImplementation(() => {
      throw new Error('reset boom');
    });
    expect(() => manager.end('user')).not.toThrow();
    await flush();
    expect(manager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'user' });
    expect(storage.stored()).toBeNull();
  });

  it('does not leave an unhandled rejection when revoke rejects', async () => {
    const { manager, effects } = setup({ stored: session });
    await manager.restore();
    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);
    try {
      (effects.revoke as jest.Mock).mockRejectedValue(new Error('network down'));
      manager.end('user');
      await flush();
      await flush();
      expect(unhandled).not.toHaveBeenCalled();
      expect(manager.store.getState().status).toBe('anonymous');
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });
});

describe('applyRefreshed (AUTH-31, AUTH-32, AUTH-50, AUTH-26, AUTH-63)', () => {
  const pair2 = { accessToken: 'ggg.hhh.iii', refreshToken: 'refresh-2' };
  const pair3 = { accessToken: 'jjj.kkk.lll', refreshToken: 'refresh-3' };

  async function authenticated() {
    const ctx = setup({ stored: session });
    await ctx.manager.restore();
    return ctx;
  }

  it('applies the new pair to memory and storage, keeps the user and the generation', async () => {
    const { manager, storage } = await authenticated();
    expect(manager.applyRefreshed(0, pair2)).toBe('applied');
    await flush();
    const expected = { ...pair2, user };
    expect(manager.getCurrent()).toEqual({ generation: 0, session: expected });
    expect(storage.stored()).toBe(JSON.stringify(expected));
  });

  it('also applies the user when it comes valid', async () => {
    const { manager, storage } = await authenticated();
    const renamed = { ...user, name: 'Ana Renomeada', email: 'nova@example.com' };
    expect(manager.applyRefreshed(0, pair2, renamed)).toBe('applied');
    await flush();
    expect(manager.getCurrent()?.session).toEqual({ ...pair2, user: renamed });
    expect(JSON.parse(storage.stored() as string)).toEqual({ ...pair2, user: renamed });
  });

  it('returns stale and changes nothing when the generation is not the current one', async () => {
    const { manager, storage, effects } = await authenticated();
    manager.end('user');
    await manager.signIn(otherUser, tokensB);
    const sessionB = { ...tokensB, user: otherUser };
    const savesBefore = storage.attempts.save;
    (effects.revoke as jest.Mock).mockClear();

    expect(manager.applyRefreshed(0, pair2, user)).toBe('stale');
    await flush();
    expect(manager.getCurrent()).toEqual({ generation: 2, session: sessionB });
    expect(storage.attempts.save).toBe(savesBefore);
    expect(storage.stored()).toBe(JSON.stringify(sessionB));
    expect(effects.revoke).not.toHaveBeenCalled();
  });

  it('returns stale when there is no session any more', async () => {
    const { manager, storage } = await authenticated();
    manager.end('expired');
    await flush();
    expect(manager.applyRefreshed(0, pair2)).toBe('stale');
    await flush();
    expect(manager.getCurrent()).toBeNull();
    expect(storage.stored()).toBeNull();
  });

  it('on a failed write keeps the new pair in memory, tries to erase the item and still returns applied (AUTH-31)', async () => {
    const { manager, storage } = await authenticated();
    storage.failNext('save');
    expect(manager.applyRefreshed(0, pair2)).toBe('applied');
    await flush();
    expect(manager.getCurrent()?.session).toEqual({ ...pair2, user });
    expect(storage.attempts.erase).toBe(1);
    expect(storage.stored()).toBeNull();
  });

  it.each([
    ['admin', { admin: true, super_admin: false }],
    ['super_admin', { admin: false, super_admin: true }],
    ['admin and super_admin', { admin: true, super_admin: true }],
  ])('treats a refreshed user with %s as trainer: ends the session, revokes the NEW token, stores nothing (AUTH-63)', async (_label, flags) => {
    const { manager, storage, effects } = await authenticated();
    const states: SessionState[] = [];
    manager.store.subscribe((state) => states.push(state));
    const trainerUser = { ...user, ...flags };
    const savesBefore = storage.attempts.save;

    expect(manager.applyRefreshed(0, pair2, trainerUser)).toBe('trainer');
    await flush();

    expect(effects.revoke).toHaveBeenCalledTimes(1);
    expect(effects.revoke).toHaveBeenCalledWith('refresh-2');
    expect(manager.store.getState()).toMatchObject({ status: 'anonymous', endReason: 'trainer', session: null });
    expect(storage.stored()).toBeNull();
    expect(storage.attempts.save).toBe(savesBefore);
    for (const state of states) {
      if (state.session) expect(state.session.user).toEqual(user);
    }
    expect(JSON.stringify(states)).not.toContain('"admin":true');
    expect(JSON.stringify(states)).not.toContain('"super_admin":true');
  });

  it('ends with the trainer reason only when the generation is current', async () => {
    const { manager, effects } = await authenticated();
    manager.end('user');
    await manager.signIn(otherUser, tokensB);
    (effects.revoke as jest.Mock).mockClear();
    expect(manager.applyRefreshed(0, pair2, { ...user, admin: true })).toBe('stale');
    expect(manager.getCurrent()?.session.user).toEqual(otherUser);
    expect(effects.revoke).not.toHaveBeenCalled();
  });

  it('leaves the item absent when end(user) arrives in the middle of the write', async () => {
    const { manager, storage, effects } = await authenticated();
    const releaseSave = storage.holdNext('save');
    manager.applyRefreshed(0, pair2);
    await flush();
    manager.end('user');
    releaseSave();
    await flush();

    expect(storage.stored()).toBeNull();
    const reopened = createSessionManager({ storage, effects });
    await reopened.restore();
    expect(reopened.store.getState().status).toBe('anonymous');
  });

  it('discards a queued write when the session ended before it ran, and writes only the live session', async () => {
    const { manager, storage, effects } = await authenticated();
    const releaseFirst = storage.holdNext('save');
    manager.applyRefreshed(0, pair2); // first save starts and is held
    await flush();
    manager.applyRefreshed(0, pair3); // second save waits in the queue
    manager.end('user');
    releaseFirst();
    await flush();

    const saves = storage.log.filter((entry) => entry.op === 'save');
    expect(saves).toHaveLength(1);
    expect(storage.stored()).toBeNull();
    const reopened = createSessionManager({ storage, effects });
    await reopened.restore();
    expect(reopened.store.getState().status).toBe('anonymous');
  });
});

describe('updateUser (AUTH-20, AUTH-50)', () => {
  const pair2 = { accessToken: 'ggg.hhh.iii', refreshToken: 'refresh-2' };
  const pair3 = { accessToken: 'jjj.kkk.lll', refreshToken: 'refresh-3' };

  async function authenticated() {
    const ctx = setup({ stored: session });
    await ctx.manager.restore();
    return ctx;
  }

  it('updates name and email in memory and writes the item with the current tokens', async () => {
    const { manager, storage } = await authenticated();
    manager.applyRefreshed(0, pair2); // tokens rotated before /me answers
    manager.updateUser(0, { ...user, name: 'Ana Maria', email: 'ana.maria@example.com' });
    await flush();
    const expected = { ...pair2, user: { ...user, name: 'Ana Maria', email: 'ana.maria@example.com' } };
    expect(manager.getCurrent()?.session).toEqual(expected);
    expect(JSON.parse(storage.stored() as string)).toEqual(expected);
  });

  it('writes the live tokens, not the ones present when it was called', async () => {
    const { manager, storage } = await authenticated();
    const releaseFirst = storage.holdNext('save');
    manager.applyRefreshed(0, pair2); // save held
    await flush();
    manager.updateUser(0, { ...user, name: 'Nome Novo' }); // queued behind the held save
    manager.applyRefreshed(0, pair3); // rotates again before the queued write runs
    releaseFirst();
    await flush();

    const saves = storage.log.flatMap((entry) => (entry.op === 'save' ? [entry.session] : []));
    expect(saves.map((saved) => saved.refreshToken)).toEqual(['refresh-2', 'refresh-3', 'refresh-3']);
    expect(saves[1].user.name).toBe('Nome Novo');
    expect(JSON.parse(storage.stored() as string)).toEqual({ ...pair3, user: { ...user, name: 'Nome Novo' } });
  });

  it('ignores a failed write: memory keeps the update and nothing is erased', async () => {
    const { manager, storage } = await authenticated();
    storage.failNext('save');
    expect(() => manager.updateUser(0, { ...user, name: 'Outro Nome' })).not.toThrow();
    await flush();
    expect(manager.getCurrent()?.session.user.name).toBe('Outro Nome');
    expect(storage.attempts.erase).toBe(0);
  });

  it('does nothing with a stale generation', async () => {
    const { manager, storage } = await authenticated();
    manager.end('user');
    await flush();
    const savesBefore = storage.attempts.save;
    manager.updateUser(0, { ...user, name: 'Fantasma' });
    await flush();
    expect(manager.getCurrent()).toBeNull();
    expect(storage.attempts.save).toBe(savesBefore);
  });

  it('does not alter the new account after end and a new signIn (AUTH-50)', async () => {
    const { manager, storage } = await authenticated();
    manager.end('user');
    await manager.signIn(otherUser, tokensB);
    manager.updateUser(0, { ...user, name: 'Conta Antiga', email: 'antiga@example.com' });
    await flush();
    const sessionB = { ...tokensB, user: otherUser };
    expect(manager.getCurrent()).toEqual({ generation: 2, session: sessionB });
    expect(storage.stored()).toBe(JSON.stringify(sessionB));
  });

  it('leaves the item absent when end(user) arrives in the middle of the write', async () => {
    const { manager, storage, effects } = await authenticated();
    const releaseSave = storage.holdNext('save');
    manager.updateUser(0, { ...user, name: 'Nome Novo' });
    await flush();
    manager.end('user');
    releaseSave();
    await flush();

    expect(storage.stored()).toBeNull();
    const reopened = createSessionManager({ storage, effects });
    await reopened.restore();
    expect(reopened.store.getState().status).toBe('anonymous');
  });
});
