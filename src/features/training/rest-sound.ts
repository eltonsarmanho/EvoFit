import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { sessionManager } from '@/features/auth/session';
import { getLocalDb } from '@/features/training/outbox';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';

/** Row of `response_cache` with the choice of the beep, which stays on the device, per student (WUI-10). */
export const REST_SOUND_KEY = 'rest:sound';

let player: AudioPlayer | null = null;

/** On unless the student turned it off. */
export async function readRestSound(userId: string): Promise<boolean> {
  try {
    return (await getResponse(getLocalDb(), userId, REST_SOUND_KEY))?.body !== false;
  } catch {
    return true;
  }
}

export async function saveRestSound(userId: string, on: boolean): Promise<void> {
  try {
    await putResponse(getLocalDb(), userId, REST_SOUND_KEY, on, Date.now());
  } catch {
    // the choice is lost on the next launch, nothing else
  }
}

/**
 * The beep of the end of a rest (WUI-07): it plays over the student's music and follows the silent mode of the
 * phone (iOS and Android), so a silent phone only vibrates. A failure is silent, since the vibration and the text still tell (WUI-09).
 */
export async function playRestSound(): Promise<void> {
  try {
    const state = sessionManager.store.getState();
    if (state.status !== 'authenticated' || !(await readRestSound(String(state.session.user.id)))) return;
    if (player === null) {
      await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
      player = createAudioPlayer(require('@/../assets/sounds/rest-end.wav'));
    }
    await player.seekTo(0);
    player.play();
  } catch {
    // no audio available
  }
}
