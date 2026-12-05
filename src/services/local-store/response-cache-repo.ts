import type { CachedResponseRow, LocalDb } from '@/services/local-store/local-db';

export interface CachedResponse {
  body: unknown;
  /** ms epoch of the fetch that produced the body (TRAIN-21). */
  fetchedAt: number;
}

/** Stores the already validated body of `key`, replacing the previous one (TRAIN-21). */
export async function putResponse(db: LocalDb, userId: string, key: string, body: unknown, fetchedAt: number): Promise<void> {
  await db.run(
    `INSERT INTO response_cache (user_id, key, body, fetched_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (user_id, key) DO UPDATE SET body = excluded.body, fetched_at = excluded.fetched_at`,
    [userId, key, JSON.stringify(body), fetchedAt],
  );
}

/** The stored response of `userId` for `key`, or null (TRAIN-21, TRAIN-22). */
export async function getResponse(db: LocalDb, userId: string, key: string): Promise<CachedResponse | null> {
  const row = await db.first<CachedResponseRow>('SELECT * FROM response_cache WHERE user_id = ? AND key = ?', [userId, key]);
  return row ? { body: JSON.parse(row.body) as unknown, fetchedAt: row.fetched_at } : null;
}

/** Deletes the stored response of `userId` for `key`; a missing key is a no-op (UNSCH-08). */
export async function deleteResponse(db: LocalDb, userId: string, key: string): Promise<void> {
  await db.run('DELETE FROM response_cache WHERE user_id = ? AND key = ?', [userId, key]);
}
