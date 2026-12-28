import { sessionManager } from '@/features/auth/session';
import { closeWorkout, forgetHeld } from '@/features/training/draft-store';
import { getLocalDb } from '@/features/training/outbox';
import { countUnsent } from '@/services/local-store/outbox-repo';
import { removeReports } from '@/features/report/file';
import { eraseUser } from '@/services/local-store/user-data';

/** How many records of `userId` are not yet confirmed by the server: pending, sending and attention (TRAIN-39). */
export async function inspectBeforeSignOut(userId: string): Promise<{ unsent: number }> {
  return { unsent: await countUnsent(getLocalDb(), userId) };
}

/**
 * Erases the drafts, queue and stored responses of `userId` and ends the session as a user sign-out
 * (TRAIN-42, TRAIN-43). Erasing is best effort: a failure never keeps the student signed in.
 */
export async function signOutDiscarding(userId: string): Promise<void> {
  closeWorkout(); // memory of the open workout would otherwise outlive the erased rows
  forgetHeld();
  try {
    removeReports();
    await eraseUser(getLocalDb(), userId);
  } catch {
    // the purge of other users at the next login removes what is left (design: Error Handling)
  }
  sessionManager.end('user');
}
