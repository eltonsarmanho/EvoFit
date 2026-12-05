import type { LocalDb } from '@/services/local-store/local-db';

const USER_TABLES = ['drafts', 'outbox', 'response_cache'] as const;

/** Deletes drafts, queue and stored responses of `userId`; a failure undoes all of it (TRAIN-42, TRAIN-43). */
export function eraseUser(db: LocalDb, userId: string): Promise<void> {
  return db.transaction(async (tx) => {
    for (const table of USER_TABLES) await tx.run(`DELETE FROM ${table} WHERE user_id = ?`, [userId]);
  });
}

/** Deletes everything in the three tables that does not belong to `keepUserId` (TRAIN-36). */
export function purgeOtherUsers(db: LocalDb, keepUserId: string): Promise<void> {
  return db.transaction(async (tx) => {
    for (const table of USER_TABLES) await tx.run(`DELETE FROM ${table} WHERE user_id <> ?`, [keepUserId]);
  });
}

/** Deletes only the stored responses of `userId` (TRAIN-43). */
export async function eraseResponseCache(db: LocalDb, userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run('DELETE FROM response_cache WHERE user_id = ?', [userId]);
  });
}
