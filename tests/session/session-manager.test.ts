import * as fs from 'fs';
import * as path from 'path';

import {
  SessionStorageError,
  createSessionManager,
  type SessionEffects,
  type SessionState,
} from '@/services/session/session-manager';

import { createMemorySessionStorage } from '../support/memory-session-storage';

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
