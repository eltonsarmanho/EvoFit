import { Appearance } from 'react-native';
import { create } from 'zustand';

import { getLocalDb } from '@/features/training/outbox';
import { getSettings, putSettings, settingsSchema, type AppSettings } from '@/services/endpoints/settings';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';

export const SETTINGS_SAVE_ERROR = 'Não foi possível guardar a escolha.';
export const DEFAULT_SETTINGS: AppSettings = { appearance: 'system', rest_timer_enabled: false };
const CACHE_KEY = 'settings';

export const useSettings = create<{ values: AppSettings; saveError: string | null }>(() => ({
  values: DEFAULT_SETTINGS,
  saveError: null,
}));

/** The student the choices in memory belong to, the choices not yet confirmed, and a counter of loads. */
let owner: string | null = null;
let unsent: Partial<AppSettings> = {};
/** The fields chosen since the last read of the server was asked. */
let chosen: Partial<AppSettings> = {};
let generation = 0;
let sending: Promise<void> = Promise.resolve();

function apply(values: AppSettings): void {
  useSettings.setState({ values });
  Appearance.setColorScheme(values.appearance === 'system' ? 'unspecified' : values.appearance);
}

/** The device copy, with what the server has not confirmed (CONF-09). */
async function keep(userId: string, values: AppSettings): Promise<void> {
  await putResponse(getLocalDb(), userId, CACHE_KEY, { values, unsent }, Date.now());
}

async function kept(userId: string): Promise<{ values: AppSettings; unsent: Partial<AppSettings> } | null> {
  try {
    const body = (await getResponse(getLocalDb(), userId, CACHE_KEY))?.body as { values?: unknown; unsent?: unknown } | undefined;
    const values = settingsSchema.safeParse(body?.values);
    const pending = settingsSchema.partial().safeParse(body?.unsent);
    return values.success ? { values: values.data, unsent: pending.success ? pending.data : {} } : null;
  } catch {
    return null;
  }
}

/** One send at a time, always of the latest unconfirmed choices of the student who made them. */
function send(): Promise<void> {
  const userId = owner;
  sending = sending.then(async () => {
    const patch = unsent;
    if (userId === null || owner !== userId || Object.keys(patch).length === 0) return;
    try {
      await putSettings(patch);
      // A newer choice of the same field replaced `unsent`, so it stays pending.
      if (owner !== userId || unsent !== patch) return;
      unsent = {};
      await keep(userId, useSettings.getState().values);
    } catch {
      // stays unsent: the next opening of the app sends it again
    }
  });
  return sending;
}

/**
 * Applies the device copy at once, sends what is unsent and reads the server's (CONF-04, CONF-09, CONF-10). Called when
 * a student signs in and when the app returns to the foreground.
 */
export async function loadSettings(userId: string): Promise<void> {
  if (owner !== userId) {
    unsent = {};
    apply(DEFAULT_SETTINGS);
  }
  owner = userId;
  const mine = ++generation;
  const copy = await kept(userId);
  if (mine !== generation) return;
  // A choice in memory that the device could not keep is newer than the copy.
  unsent = { ...copy?.unsent, ...unsent };
  if (copy) apply({ ...copy.values, ...unsent });
  await send();
  if (mine !== generation) return;
  chosen = {};
  try {
    const server = await getSettings();
    if (mine !== generation) return;
    // A choice made while the answer was on its way is newer than the answer, for that field only.
    apply({ ...server, ...unsent, ...chosen });
    await keep(userId, useSettings.getState().values);
  } catch {
    // offline or an older server: the copy, or the defaults, stay
  }
}

/** A choice of the student: applied at once, kept on the device and sent (CONF-03, CONF-08). */
export async function changeSettings(patch: Partial<AppSettings>): Promise<void> {
  const values = { ...useSettings.getState().values, ...patch };
  apply(values);
  useSettings.setState({ saveError: null });
  if (owner === null) return;
  unsent = { ...unsent, ...patch };
  chosen = { ...chosen, ...patch };
  try {
    await keep(owner, values);
  } catch {
    useSettings.setState({ saveError: SETTINGS_SAVE_ERROR });
  }
  await send();
}

/** Signed out: the app follows the device again (CONF-11). */
export function resetSettings(): void {
  owner = null;
  unsent = {};
  generation += 1;
  apply(DEFAULT_SETTINGS);
  useSettings.setState({ saveError: null });
}
