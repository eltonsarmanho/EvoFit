import { act, renderHook } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { isOnline } from '@/features/training/connectivity';
import { useSignOut } from '@/features/training/use-sign-out';
import { upsertDraft } from '@/services/local-store/drafts-repo';
import { migrate } from '@/services/local-store/migrations';
import { enqueue } from '@/services/local-store/outbox-repo';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';

let mockDb: TestDb;
const mockEnd = jest.fn();
const mockFlush = jest.fn();

jest.mock('@/features/training/outbox', () => ({
  getLocalDb: () => mockDb,
  getOutbox: () => ({ flushNow: mockFlush, kick: jest.fn() }),
}));
jest.mock('@/features/training/connectivity', () => ({ isOnline: jest.fn() }));
jest.mock('@/features/auth/session', () => ({
  sessionManager: {
    getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }),
    end: (reason: string) => mockEnd(reason),
  },
}));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), ImpactFeedbackStyle: { Light: 'light' } }));

const online = jest.mocked(isOnline);
let alert: jest.SpyInstance;

async function queue(count: number, userId = '7') {
  for (let id = 1; id <= count; id += 1) {
    await enqueue(mockDb, userId, { schedule_id: 10, exercise_id: id, payload: '{}', now: 1 });
  }
}
const countRows = async (table: string) => (await mockDb.first<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))!.n;

/** The dialog shown by the n-th `Alert.alert` call. */
function dialog(call = 0) {
  const [title, message, buttons, options] = alert.mock.calls[call] as [string, string | undefined, AlertButton[], { cancelable?: boolean }];
  const press = (text: string) =>
    act(async () => {
      await buttons.find((button) => button.text === text)?.onPress?.();
      for (let i = 0; i < 30; i += 1) await Promise.resolve();
    });
  return { title, message, buttons, options, labels: buttons.map((button) => button.text), press };
}

async function open() {
  const hook = await renderHook(() => useSignOut());
  await act(async () => {
    await hook.result.current.requestSignOut();
  });
}

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  mockEnd.mockReset();
  mockFlush.mockReset();
  online.mockReturnValue(true);
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.restoreAllMocks();
  mockDb.close();
});

describe('TRAIN-39: unsent records and a connection', () => {
  it('asks with the count and the three actions, and does not end the session', async () => {
    await queue(3);

    await open();

    expect(alert).toHaveBeenCalledTimes(1);
    const shown = dialog();
    expect(shown.title).toBe('3 registros não enviados');
    expect(shown.labels).toEqual(['Cancelar', 'Tentar enviar agora', 'Sair e descartar']);
    expect(shown.buttons.map((button) => button.style)).toEqual(['cancel', undefined, 'destructive']);
    expect(shown.options.cancelable).toBe(true);
    expect(mockEnd).not.toHaveBeenCalled();
  });

  it('counts only the items of the current user', async () => {
    await queue(2);
    await queue(5, '8');

    await open();

    expect(dialog().title).toBe('2 registros não enviados');
  });
});

describe('TRAIN-40: Tentar enviar agora', () => {
  it('flushes with a 20 s limit and signs out when everything was confirmed', async () => {
    await queue(2);
    mockFlush.mockImplementation(async () => {
      await mockDb.run('DELETE FROM outbox');
      return { remaining: 0 };
    });
    await open();

    await dialog().press('Tentar enviar agora');

    expect(mockFlush).toHaveBeenCalledWith(20000);
    expect(mockEnd).toHaveBeenCalledWith('user');
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('reopens the dialog with the remaining count when something was not confirmed, without ending the session', async () => {
    await queue(3);
    mockFlush.mockImplementation(async () => {
      await mockDb.run('DELETE FROM outbox WHERE exercise_id <> 3');
      return { remaining: 1 };
    });
    await open();

    await dialog().press('Tentar enviar agora');

    expect(alert).toHaveBeenCalledTimes(2);
    expect(dialog(1).title).toBe('1 registro não enviado');
    expect(mockEnd).not.toHaveBeenCalled();
  });

  it('trusts the stored count, not the advisory number the flush returns', async () => {
    await queue(2);
    mockFlush.mockResolvedValue({ remaining: 0 });
    await open();

    await dialog().press('Tentar enviar agora');

    expect(mockEnd).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledTimes(2);
    expect(dialog(1).title).toBe('2 registros não enviados');
  });

  it('after a failed flush the dialog comes back with the connection state of that moment (offline: no send button)', async () => {
    await queue(2);
    mockFlush.mockImplementation(async () => {
      online.mockReturnValue(false);
      return { remaining: 2 };
    });
    await open();

    await dialog().press('Tentar enviar agora');

    expect(dialog(1).labels).toEqual(['Cancelar', 'Sair e descartar']);
  });
});

describe('TRAIN-41: no connection', () => {
  it('offers only Sair e descartar and Cancelar, with the loss text', async () => {
    online.mockReturnValue(false);
    await queue(3);

    await open();

    const shown = dialog();
    expect(shown.labels).toEqual(['Cancelar', 'Sair e descartar']);
    expect(shown.title).toBe('3 registros não enviados');
    expect(shown.message).toBe('Os 3 registros não enviados serão perdidos.');
    expect(mockFlush).not.toHaveBeenCalled();
    expect(mockEnd).not.toHaveBeenCalled();
  });

  it('uses the singular for a single record', async () => {
    online.mockReturnValue(false);
    await queue(1);

    await open();

    expect(dialog().message).toBe('O 1 registro não enviado será perdido.');
  });
});

describe('TRAIN-42: Sair e descartar and Cancelar', () => {
  it('Sair e descartar erases the local data of the user and ends the session', async () => {
    await queue(2);
    await open();

    await dialog().press('Sair e descartar');

    expect(await countRows('outbox')).toBe(0);
    expect(mockEnd).toHaveBeenCalledTimes(1);
    expect(mockEnd).toHaveBeenCalledWith('user');
  });

  it('Cancelar keeps the session and every stored record', async () => {
    await queue(2);
    await open();

    await dialog().press('Cancelar');

    expect(mockEnd).not.toHaveBeenCalled();
    expect(await countRows('outbox')).toBe(2);
    expect(mockFlush).not.toHaveBeenCalled();
  });
});

describe('TRAIN-43: nothing unsent', () => {
  it('keeps the current "Sair da conta?" confirmation', async () => {
    await open();

    const shown = dialog();
    expect(shown.title).toBe('Sair da conta?');
    expect(shown.message).toBeUndefined();
    expect(shown.buttons.map(({ text, style }) => ({ text, style }))).toEqual([
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive' },
    ]);
    expect(shown.options.cancelable).toBe(true);
    expect(mockEnd).not.toHaveBeenCalled();
  });

  it('Sair erases drafts and stored responses and ends the session', async () => {
    await upsertDraft(mockDb, '7', {
      schedule_id: 10,
      exercise_id: 1,
      workout_date: '2026-12-04',
      loads: '["40"]',
      checked: '[true]',
      concluded_version: 1,
      saved_version: 1,
      dirty: 0,
      updated_at: 1,
    });
    await open();

    await dialog().press('Sair');

    expect(await countRows('drafts')).toBe(0);
    expect(mockEnd).toHaveBeenCalledWith('user');
  });

  it('when the stored queue cannot be read it asks the plain question and, on Sair, ends the session without erasing', async () => {
    await queue(2);
    const failing = jest.spyOn(mockDb, 'first').mockRejectedValue(new Error('disk error'));
    await open();

    expect(dialog().title).toBe('Sair da conta?');
    await dialog().press('Sair');
    failing.mockRestore();

    expect(mockEnd).toHaveBeenCalledWith('user');
    expect(await countRows('outbox')).toBe(2);
  });
});
