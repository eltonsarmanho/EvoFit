import AsyncStorage from '@react-native-async-storage/async-storage';

import { eraseStoredSession } from '@/services/session/secure-session-store';

const FIRST_RUN_KEY = 'evofit.first-run.v1';

/**
 * AUTH-43: the iOS keychain survives uninstalling, so on the first launch after an install
 * (flag absent) a residual session is erased before it can be restored. The flag is written
 * only after the erase succeeded; any failure leaves it unwritten (retry next launch).
 * Never throws.
 */
export async function eraseResidualSessionOnFirstRun(): Promise<void> {
  try {
    if ((await AsyncStorage.getItem(FIRST_RUN_KEY)) !== null) return;
    if (!(await eraseStoredSession())) return;
    await AsyncStorage.setItem(FIRST_RUN_KEY, '1');
  } catch {
    // flag read or write failed: nothing else to do, next launch tries again
  }
}
