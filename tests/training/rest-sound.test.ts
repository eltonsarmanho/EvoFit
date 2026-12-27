import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

import { sessionManager } from '@/features/auth/session';
import { getLocalDb } from '@/features/training/outbox';
import { playRestSound, readRestSound, saveRestSound } from '@/features/training/rest-sound';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb } from '../support/sqlite-db';

jest.mock('@/features/training/outbox', () => ({ getLocalDb: jest.fn() }));
jest.mock('@/features/auth/session', () => ({ sessionManager: { store: { getState: jest.fn() } } }));

const signedIn = (id: number) => jest.mocked(sessionManager.store.getState).mockReturnValue({ status: 'authenticated', session: { user: { id } } } as never);
const create = jest.mocked(createAudioPlayer);
let db: Awaited<ReturnType<typeof createSqliteDb>>;

beforeAll(async () => {
  db = await createSqliteDb();
  await migrate(db);
});
beforeEach(() => jest.mocked(getLocalDb).mockReturnValue(db));
afterAll(() => db.close());

const plays = () => create.mock.results.flatMap((result) => jest.mocked(result.value.play).mock.calls).length;

describe('WUI-07, WUI-09, WUI-10: the beep of the rest', () => {
  it('is on by default and each student keeps their own choice', async () => {
    expect(await readRestSound('1')).toBe(true);

    await saveRestSound('1', false);

    expect(await readRestSound('1')).toBe(false);
    expect(await readRestSound('2')).toBe(true);
  });

  it('plays nothing with the choice off or without a student', async () => {
    signedIn(1);
    await playRestSound();
    jest.mocked(sessionManager.store.getState).mockReturnValue({ status: 'unauthenticated' } as never);
    await playRestSound();

    expect(create).not.toHaveBeenCalled();
  });

  it('follows the silent switch, mixes with music and plays once per call', async () => {
    signedIn(2);

    await playRestSound();
    await playRestSound();

    expect(setAudioModeAsync).toHaveBeenCalledWith({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
    expect(create).toHaveBeenCalledTimes(1);
    expect(plays()).toBe(2);
    // Every beep starts from the beginning, or only the first one would be heard.
    const { seekTo, play } = create.mock.results[0].value;
    expect(jest.mocked(seekTo).mock.calls).toEqual([[0], [0]]);
    expect(jest.mocked(seekTo).mock.invocationCallOrder[1]).toBeLessThan(jest.mocked(play).mock.invocationCallOrder[1]);
  });

  it('a failure of the audio is silent', async () => {
    signedIn(2);
    jest.mocked(create.mock.results[0].value.seekTo).mockRejectedValueOnce(new Error('no audio'));

    await expect(playRestSound()).resolves.toBeUndefined();
  });
});
