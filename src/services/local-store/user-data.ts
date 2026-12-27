import type { LocalDb } from '@/services/local-store/local-db';

const USER_TABLES = ['drafts', 'outbox', 'response_cache'] as const;

/** Rows of `response_cache` that are a choice of the student on this device, not data: they stay (WUI-16). */
export const REST_SOUND_KEY = 'rest:sound';
export const SHOW_NAME_KEY = 'share:show-name';
export const DISMISSED_UPDATE_KEY = 'update:dismissed';

const erasable = (table: (typeof USER_TABLES)[number]) =>
  table === 'response_cache' ? ` AND key NOT IN ('${REST_SOUND_KEY}', '${SHOW_NAME_KEY}', '${DISMISSED_UPDATE_KEY}')` : '';

/** Deletes drafts, queue and stored responses of `userId`; a failure undoes all of it (TRAIN-42, TRAIN-43). */
export function eraseUser(db: LocalDb, userId: string): Promise<void> {
  return db.transaction(async (tx) => {
    for (const table of USER_TABLES) await tx.run(`DELETE FROM ${table} WHERE user_id = ?${erasable(table)}`, [userId]);
  });
}

/** Deletes everything in the three tables that does not belong to `keepUserId` (TRAIN-36). */
export function purgeOtherUsers(db: LocalDb, keepUserId: string): Promise<void> {
  return db.transaction(async (tx) => {
    for (const table of USER_TABLES) await tx.run(`DELETE FROM ${table} WHERE user_id <> ?${erasable(table)}`, [keepUserId]);
  });
}
