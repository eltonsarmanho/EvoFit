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
    expect(await copy()).toEqual({ values: dark, unsent: {} });
  });

  it('CONF-04: offline it uses the copy of this student', async () => {
    await putResponse(mockDb, '7', 'settings', { values: dark, unsent: {} }, 1);
    read.mockRejectedValue(offline);

    await loadSettings('7');

    expect(values()).toEqual(dark);
  });

  it('a copy that cannot be read falls back to the defaults', async () => {
    await putResponse(mockDb, '7', 'settings', { values: { appearance: 'blue' }, unsent: {} }, 1);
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

  it('applies at once, sends only the changed field and marks the copy as sent', async () => {
    await changeSettings({ appearance: 'light' });

    expect(scheme).toHaveBeenLastCalledWith('light');
    expect(write).toHaveBeenLastCalledWith({ appearance: 'light' });
    expect(await copy()).toEqual({ values: { appearance: 'light', rest_timer_enabled: false }, unsent: {} });
  });

  it('keeps an unsent choice and sends it on the next opening, over the server', async () => {
    write.mockRejectedValue(offline);
    await changeSettings({ rest_timer_enabled: true });
    expect(await copy()).toMatchObject({ unsent: { rest_timer_enabled: true } });
    write.mockReset();
    write.mockResolvedValue(undefined);
    read.mockResolvedValue({ appearance: 'dark', rest_timer_enabled: true });

    await loadSettings('7');

    expect(write).toHaveBeenCalledWith({ rest_timer_enabled: true });
    expect(values()).toEqual({ appearance: 'dark', rest_timer_enabled: true });
    expect(await copy()).toMatchObject({ unsent: {} });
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

describe('CONF-08 to CONF-10: order, students and late answers', () => {
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
  const until = async (condition: () => boolean) => {
    while (!condition()) await tick();
  };

  it('a choice made before the first read does not erase the other one stored on the server', async () => {
    let release: (value: AppSettings) => void = () => {};
    read.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    const loading = loadSettings('7');
    await until(() => read.mock.calls.length === 1);

    await changeSettings({ appearance: 'dark' });
    release({ appearance: 'system', rest_timer_enabled: true });
    await loading;

    expect(write.mock.calls).toEqual([[{ appearance: 'dark' }]]);
    expect(values().appearance).toBe('dark');
  });

  it('sends one at a time and the latest choice last', async () => {
    await loadSettings('7');
    let release = () => {};
    write.mockImplementationOnce(() => new Promise<void>((resolve) => (release = resolve)));

    const first = changeSettings({ appearance: 'dark' });
    await until(() => write.mock.calls.length === 1);
    const second = changeSettings({ appearance: 'light' });
    await tick();
    expect(write).toHaveBeenCalledTimes(1);
    release();
    await Promise.all([first, second]);

    expect(write.mock.calls.at(-1)).toEqual([{ appearance: 'light' }]);
    expect(await copy()).toMatchObject({ values: { appearance: 'light' }, unsent: {} });
  });

  it('never sends a queued choice to the account of the next student', async () => {
    await loadSettings('7');
    let release = () => {};
    write.mockImplementationOnce(() => new Promise<void>((resolve) => (release = resolve)));
    const first = changeSettings({ appearance: 'dark' });
    await until(() => write.mock.calls.length === 1);
    const queued = changeSettings({ rest_timer_enabled: true });
    await tick();

    const other = loadSettings('8');
    release();
    await Promise.all([first, queued, other]);

    expect(write).toHaveBeenCalledTimes(1);
    expect(values()).toEqual(DEFAULT_SETTINGS);
  });

  it('returning to the app keeps a choice the device could not store', async () => {
    await loadSettings('7');
    write.mockRejectedValue(offline);
    read.mockRejectedValue(offline);
    const run = mockDb.run.bind(mockDb);
    const broken = jest.spyOn(mockDb, 'run').mockRejectedValue(new Error('disk full'));
    await changeSettings({ appearance: 'dark' });
    broken.mockImplementation(run);

    await loadSettings('7');

    expect(values().appearance).toBe('dark');
  });
});

describe('CONF-09, CONF-10: unsent choices and late reads', () => {
  beforeEach(async () => {
    await loadSettings('7');
    write.mockRejectedValue(offline);
  });

  it('a second choice made offline keeps the first one to send', async () => {
    await changeSettings({ appearance: 'dark' });
    await changeSettings({ rest_timer_enabled: true });

    expect(await copy()).toMatchObject({ unsent: { appearance: 'dark', rest_timer_enabled: true } });
  });

  it('the answer of the server does not override a choice still unsent', async () => {
    await changeSettings({ appearance: 'dark' });
    read.mockResolvedValue({ appearance: 'light', rest_timer_enabled: true });

    await loadSettings('7');

    expect(values()).toEqual({ appearance: 'dark', rest_timer_enabled: true });
  });

  it('choosing while the answer is on its way still shows the other stored field', async () => {
    write.mockResolvedValue(undefined);
    let release: (value: AppSettings) => void = () => {};
    read.mockClear();
    read.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    const loading = loadSettings('7');
    while (read.mock.calls.length === 0) await new Promise((resolve) => setTimeout(resolve, 0));

    await changeSettings({ appearance: 'dark' });
    release({ appearance: 'light', rest_timer_enabled: true });
    await loading;

    expect(values()).toEqual({ appearance: 'dark', rest_timer_enabled: true });
  });
});

describe('CONF-03, CONF-10: choosing during a load', () => {
  const until = async (condition: () => boolean) => {
    while (!condition()) await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const server: AppSettings = { appearance: 'light', rest_timer_enabled: false };

  beforeEach(async () => {
    await loadSettings('7');
  });

  it('keeps both of two choices made during one read', async () => {
    let release: (value: AppSettings) => void = () => {};
    read.mockClear();
    read.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    const loading = loadSettings('7');
    await until(() => read.mock.calls.length === 1);

    await changeSettings({ appearance: 'dark' });
    await changeSettings({ rest_timer_enabled: true });
    release(server);
    await loading;

    expect(values()).toEqual(dark);
  });

  it('keeps a choice made while a pending one is sent again', async () => {
    write.mockRejectedValueOnce(offline);
    await changeSettings({ rest_timer_enabled: true });
    let release = () => {};
    write.mockClear();
    write.mockImplementationOnce(() => new Promise<void>((resolve) => (release = resolve)));
    // The server answers only after the new choice was sent, with what it had before it.
    let answer: (value: AppSettings) => void = () => {};
    read.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const loading = loadSettings('7');
    await until(() => write.mock.calls.length === 1);

    const choosing = changeSettings({ appearance: 'dark' });
    release();
    await choosing;
    answer({ appearance: 'light', rest_timer_enabled: true });
    await loading;

    expect(values()).toEqual(dark);
  });
});
