import { Appearance } from 'react-native';

import { changeSettings, DEFAULT_SETTINGS, loadSettings, resetSettings, SETTINGS_SAVE_ERROR, useSettings } from '@/features/settings/store';
import { AppApiError } from '@/services/api/errors';
import { getSettings, putSettings, type AppSettings } from '@/services/endpoints/settings';
import { migrate } from '@/services/local-store/migrations';
import { getResponse, putResponse } from '@/services/local-store/response-cache-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let mockDb: TestDb;
jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => mockDb }));
jest.mock('@/services/endpoints/settings', () => ({
  ...jest.requireActual('@/services/endpoints/settings'),
  getSettings: jest.fn(),
  putSettings: jest.fn(),
}));

const read = jest.mocked(getSettings);
const write = jest.mocked(putSettings);
const scheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => undefined);
const offline = new AppApiError('network');
const dark: AppSettings = { appearance: 'dark', rest_timer_enabled: true };
const values = () => useSettings.getState().values;
const copy = async (userId = '7') => (await getResponse(mockDb, userId, 'settings'))?.body;

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  resetSettings();
  read.mockReset();
  read.mockResolvedValue(DEFAULT_SETTINGS);
  write.mockReset();
  write.mockResolvedValue(undefined);
  scheme.mockClear();
});
afterEach(() => mockDb.close());

describe('CONF-02, CONF-10: signing in', () => {
  it('without any choice follows the device with the rest timer off', async () => {
    read.mockRejectedValue(offline);

    await loadSettings('7');

    expect(values()).toEqual({ appearance: 'system', rest_timer_enabled: false });
    expect(scheme).toHaveBeenLastCalledWith('unspecified');
  });

  it("uses the server's choices and keeps a copy", async () => {
    read.mockResolvedValue(dark);

    await loadSettings('7');

    expect(values()).toEqual(dark);
    expect(scheme).toHaveBeenLastCalledWith('dark');
    expect(await copy()).toEqual({ values: dark, unsent: false });
  });

  it('CONF-04: offline it uses the copy of this student', async () => {
    await putResponse(mockDb, '7', 'settings', { values: dark, unsent: false }, 1);
    read.mockRejectedValue(offline);

    await loadSettings('7');

    expect(values()).toEqual(dark);
  });

  it('a copy that cannot be read falls back to the defaults', async () => {
    await putResponse(mockDb, '7', 'settings', { values: { appearance: 'blue' }, unsent: false }, 1);
    read.mockRejectedValue(offline);

    await loadSettings('7');

    expect(values()).toEqual(DEFAULT_SETTINGS);
  });

  it('another student does not inherit them', async () => {
    read.mockResolvedValue(dark);
    await loadSettings('7');
    read.mockRejectedValue(offline);

    await loadSettings('8');

    expect(values()).toEqual(DEFAULT_SETTINGS);
  });

  it('drops an answer that arrives after another student signed in', async () => {
    let release: (value: AppSettings) => void = () => {};
    read.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    const first = loadSettings('7');
    while (read.mock.calls.length === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    read.mockRejectedValue(offline);
    await loadSettings('8');

    release(dark);
    await first;

    expect(values()).toEqual(DEFAULT_SETTINGS);
    expect(await copy('8')).toBeUndefined();
  });
});

describe('CONF-03, CONF-08, CONF-09: choosing', () => {
  beforeEach(async () => {
    await loadSettings('7');
  });

  it('applies at once, sends everything and marks the copy as sent', async () => {
    await changeSettings({ appearance: 'light' });

    expect(scheme).toHaveBeenLastCalledWith('light');
    expect(write).toHaveBeenLastCalledWith({ appearance: 'light', rest_timer_enabled: false });
    expect(await copy()).toEqual({ values: { appearance: 'light', rest_timer_enabled: false }, unsent: false });
  });

  it('keeps an unsent choice and sends it on the next opening, over the server', async () => {
    write.mockRejectedValue(offline);
    await changeSettings({ rest_timer_enabled: true });
    expect(await copy()).toMatchObject({ unsent: true });
    write.mockReset();
    write.mockResolvedValue(undefined);
    read.mockClear();

    await loadSettings('7');

    expect(write).toHaveBeenCalledWith({ appearance: 'system', rest_timer_enabled: true });
    expect(read).not.toHaveBeenCalled();
    expect(await copy()).toMatchObject({ unsent: false });
  });

  it('says so when the device cannot keep the choice, and still applies it', async () => {
    await mockDb.run('DROP TABLE response_cache');

    await changeSettings({ appearance: 'dark' });

    expect(values().appearance).toBe('dark');
    expect(useSettings.getState().saveError).toBe(SETTINGS_SAVE_ERROR);
  });

  it('CONF-11: signing out follows the device again', async () => {
    await changeSettings(dark);

    resetSettings();

    expect(values()).toEqual(DEFAULT_SETTINGS);
    expect(scheme).toHaveBeenLastCalledWith('unspecified');
  });
});
