import type { Session, SessionStorage } from '@/services/session/secure-session-store';

/**
 * In-memory `SessionStorage` for session manager tests, with programmable failures and manual
 * holds (no timers needed to interleave operations).
 *
 *   const storage = createMemorySessionStorage({ stored: session });
 *   storage.failNext('save');                 // next save rejects
 *   storage.failNext('erase', 1, 'false');    // next erase resolves false and keeps the item
 *   const release = storage.holdNext('save'); // next save waits until release() is called
 *
 * - `stored()` is the raw item (JSON string) or null. `stored` option may be a Session or a raw string.
 * - `log` lists the save/erase operations in the order they were applied to the item
 *   (held operations are logged when released; failed ones are not logged).
 * - `attempts` counts every call per operation, at call time.
 */
export type MemoryOp = 'load' | 'save' | 'erase';
export type MemoryLogEntry = { op: 'save'; session: Session } | { op: 'erase' };

export type MemorySessionStorage = SessionStorage & {
  stored(): string | null;
  log: MemoryLogEntry[];
  attempts: Record<MemoryOp, number>;
  failNext(op: MemoryOp, times?: number, mode?: 'reject' | 'false'): void;
  holdNext(op: MemoryOp): () => void;
};

export function createMemorySessionStorage({ stored = null }: { stored?: Session | string | null } = {}): MemorySessionStorage {
  let item: string | null = stored === null || typeof stored === 'string' ? stored : JSON.stringify(stored);
  const log: MemoryLogEntry[] = [];
  const attempts: Record<MemoryOp, number> = { load: 0, save: 0, erase: 0 };
  const failures: Record<MemoryOp, { times: number; mode: 'reject' | 'false' }> = {
    load: { times: 0, mode: 'reject' },
    save: { times: 0, mode: 'reject' },
    erase: { times: 0, mode: 'reject' },
  };
  const holds: Record<MemoryOp, Promise<void>[]> = { load: [], save: [], erase: [] };

  /** Counts the call, waits for a hold and says whether this call must fail (and how). */
  async function enter(op: MemoryOp): Promise<'reject' | 'false' | null> {
    attempts[op] += 1;
    const hold = holds[op].shift();
    if (hold) await hold;
    if (failures[op].times > 0) {
      failures[op].times -= 1;
      return failures[op].mode;
    }
    return null;
  }

  return {
    stored: () => item,
    log,
    attempts,
    failNext(op, times = 1, mode = 'reject') {
      failures[op] = { times, mode };
    },
    holdNext(op) {
      let release!: () => void;
      holds[op].push(new Promise<void>((resolve) => (release = resolve)));
      return release;
    },
    async load() {
      if (await enter('load')) throw new Error('memory storage: load failed');
      if (item === null) return null;
      try {
        return JSON.parse(item) as Session;
      } catch {
        return null;
      }
    },
    async save(session) {
      if (await enter('save')) throw new Error('memory storage: save failed');
      item = JSON.stringify(session);
      log.push({ op: 'save', session });
    },
    async erase() {
      const failure = await enter('erase');
      if (failure === 'reject') throw new Error('memory storage: erase failed');
      if (failure === 'false') return false;
      item = null;
      log.push({ op: 'erase' });
      return true;
    },
  };
}
