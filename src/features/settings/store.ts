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

/** The student the choices in memory belong to; `generation` drops what was asked for a previous one. */
let owner: string | null = null;
let generation = 0;
let sending: Promise<void> = Promise.resolve();

function apply(values: AppSettings): void {
  useSettings.setState({ values });
  Appearance.setColorScheme(values.appearance === 'system' ? 'unspecified' : values.appearance);
}

/** The device copy; `unsent` is a choice the server has not confirmed (CONF-09). */
async function keep(userId: string, values: AppSettings, unsent: boolean): Promise<void> {
  await putResponse(getLocalDb(), userId, CACHE_KEY, { values, unsent }, Date.now());
}

async function kept(userId: string): Promise<{ values: AppSettings; unsent: boolean } | null> {
  try {
    const body = (await getResponse(getLocalDb(), userId, CACHE_KEY))?.body as { values?: unknown; unsent?: unknown } | undefined;
    const values = settingsSchema.safeParse(body?.values);
    return values.success ? { values: values.data, unsent: body?.unsent === true } : null;
  } catch {
    return null;
  }
}

/** One send at a time, always of the latest choices, so an older one never arrives last. */
function send(): Promise<void> {
  sending = sending.then(async () => {
    const mine = generation;
    const userId = owner;
    const values = useSettings.getState().values;
    if (userId === null) return;
    try {
      await putSettings(values);
      if (mine === generation && useSettings.getState().values === values) await keep(userId, values, false);
    } catch {
      // stays unsent: the next opening of the app sends it again
    }
  });
  return sending;
}

/**
 * Applies the device copy at once, then sends an unsent choice or reads the server's (CONF-04, CONF-09, CONF-10).
 * Called when a student signs in and when the app returns to the foreground.
 */
export async function loadSettings(userId: string): Promise<void> {
  if (owner !== userId) apply(DEFAULT_SETTINGS);
  owner = userId;
  const mine = ++generation;
  const copy = await kept(userId);
  if (mine !== generation) return;
  if (copy) apply(copy.values);
  if (copy?.unsent) return send();
  const before = useSettings.getState().values;
  try {
    const values = await getSettings();
    // A choice made while the answer was on its way is newer than the answer.
    if (mine !== generation || useSettings.getState().values !== before) return;
    apply(values);
    await keep(userId, values, false);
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
  try {
    await keep(owner, values, true);
  } catch {
    useSettings.setState({ saveError: SETTINGS_SAVE_ERROR });
  }
  await send();
}

/** Signed out: the app follows the device again (CONF-11). */
export function resetSettings(): void {
  owner = null;
  generation += 1;
  apply(DEFAULT_SETTINGS);
  useSettings.setState({ saveError: null });
}
