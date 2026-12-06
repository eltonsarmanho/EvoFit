import fs from 'fs';
import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { MeasurementForm } from '@/features/evolution/components/measurement-form';
import { isOnline, useIsOnline } from '@/features/training/connectivity';
import { AppApiError } from '@/services/api/errors';
import { createMeasurement } from '@/services/endpoints/body-composition';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

unrefQueryTimers();

let mockDb: TestDb;

jest.mock('@/features/training/outbox', () => ({ getLocalDb: () => mockDb }));
jest.mock('@/features/training/connectivity', () => ({ isOnline: jest.fn(), useIsOnline: jest.fn() }));
jest.mock('@/features/auth/session', () => ({
  sessionManager: { getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }) },
}));
jest.mock('@/services/endpoints/body-composition', () => ({
  ...jest.requireActual('@/services/endpoints/body-composition'),
  createMeasurement: jest.fn(),
  getBodyHistory: jest.fn(),
}));

const create = jest.mocked(createMeasurement);
const onRegistered = jest.fn();
const onCancel = jest.fn();

const TIMERS = [
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate',
  'nextTick', 'queueMicrotask', 'hrtime', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame',
  'requestIdleCallback', 'cancelIdleCallback',
] as const;

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
const open = () => render(<MeasurementForm onRegistered={onRegistered} onCancel={onCancel} />, { wrapper });
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const save = () => fireEvent.press(screen.getByRole('button', { name: 'Salvar medição' }));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 6, 12, 0, 0), doNotFake: [...TIMERS] });
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  client = new QueryClient();
  jest.mocked(isOnline).mockReturnValue(true);
  jest.mocked(useIsOnline).mockReturnValue(true);
  create.mockReset();
  onRegistered.mockReset();
  onCancel.mockReset();
});
afterEach(() => {
  client.clear();
  mockDb.close();
  jest.useRealTimers();
});

describe('MeasurementForm fields (EVO-12)', () => {
  it('has visible labels, today as the date, numeric keyboards and the save button', async () => {
    await open();

    expect(screen.getByLabelText('Data (AAAA-MM-DD)').props.value).toBe('2026-12-06');
    expect(screen.getByText('Peso (kg)')).toBeTruthy();
    expect(screen.getByText('Gordura corporal (%, opcional)')).toBeTruthy();
    expect(screen.getByText('Cintura (cm, opcional)')).toBeTruthy();
    for (const label of ['Peso (kg)', 'Gordura corporal (%, opcional)', 'Cintura (cm, opcional)']) {
      expect(screen.getByLabelText(label).props.keyboardType).toBe('decimal-pad');
    }
    expect(screen.getByRole('button', { name: 'Salvar medição' })).toBeTruthy();
  });

  it('keeps the date the student sees when the day changes with the form open', async () => {
    await open();
    jest.setSystemTime(new Date(2026, 11, 7, 0, 5, 0));
    await type('Peso (kg)', '72');

    expect(screen.getByLabelText('Data (AAAA-MM-DD)').props.value).toBe('2026-12-06');
  });

  it('"Cancelar" closes without calling the API', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
  });
});

describe('MeasurementForm touch targets (EVO-21)', () => {
  it('"Cancelar" has a target of at least 44 pt', async () => {
    await open();

    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveStyle({ minHeight: 44 });
  });
});

describe('MeasurementForm validation (EVO-13)', () => {
  it.each([
    ['Peso (kg)', '', 'Informe o peso.'],
    ['Peso (kg)', '0', 'O peso deve ser maior que 0 e até 500 kg.'],
    ['Peso (kg)', '500,1', 'O peso deve ser maior que 0 e até 500 kg.'],
    ['Peso (kg)', 'abc', 'Peso inválido.'],
    ['Gordura corporal (%, opcional)', '100,1', 'A gordura deve ficar entre 0 e 100%.'],
    ['Cintura (cm, opcional)', '301', 'A cintura deve ficar entre 0 e 300 cm.'],
    ['Data (AAAA-MM-DD)', '2026-12-07', 'A data não pode ser futura.'],
  ])('%s = "%s" shows "%s" next to the field and does not send', async (label, value, message) => {
    await open();
    if (label !== 'Peso (kg)') await type('Peso (kg)', '72');
    await type(label, value);

    await save();

    expect(screen.getByText(message)).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
    expect(onRegistered).not.toHaveBeenCalled();
  });

  it('editing a field clears its error', async () => {
    await open();
    await save();
    expect(screen.getByText('Informe o peso.')).toBeTruthy();

    await type('Peso (kg)', '7');

    expect(screen.queryByText('Informe o peso.')).toBeNull();
  });
});

describe('MeasurementForm offline (EVO-15)', () => {
  it('disables the save button and says why in text', async () => {
    jest.mocked(useIsOnline).mockReturnValue(false);
    jest.mocked(isOnline).mockReturnValue(false);
    await open();
    await type('Peso (kg)', '72');

    expect(screen.getByText('Registrar precisa de internet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Salvar medição' }).props.accessibilityState.disabled).toBe(true);
    await save();
    expect(create).not.toHaveBeenCalled();
  });

  it('online does not show the offline text', async () => {
    await open();
    expect(screen.queryByText('Registrar precisa de internet.')).toBeNull();
  });
});

describe('MeasurementForm sending (EVO-14..17)', () => {
  it('sends "72,5" as 72.5 with the optional fields and closes with "Medição registrada." after the 2xx', async () => {
    const gate = deferred<void>();
    create.mockReturnValue(gate.promise);
    await open();
    await type('Peso (kg)', '72,5');
    await type('Gordura corporal (%, opcional)', '18.2');
    await type('Cintura (cm, opcional)', '80');

    await save();

    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      measurement_date: '2026-12-06',
      weight: 72.5,
      body_fat_percentage: 18.2,
      waist_circumference: 80,
    });
    expect(onRegistered).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Salvar medição' }).props.accessibilityState).toMatchObject({ busy: true });

    await act(async () => {
      gate.resolve();
    });

    expect(onRegistered).toHaveBeenCalledWith('Medição registrada.');
  });

  it('a double tap sends once', async () => {
    const gate = deferred<void>();
    create.mockReturnValue(gate.promise);
    await open();
    await type('Peso (kg)', '72');

    await save();
    await save();
    await act(async () => {
      gate.resolve();
    });

    expect(create).toHaveBeenCalledTimes(1);
    expect(onRegistered).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['404', new AppApiError('http', { status: 404 }), 'Seu perfil de aluno ainda não foi criado. Fale com seu treinador.'],
    ['422', new AppApiError('http', { status: 422 }), 'Confira os valores informados.'],
    ['network', new AppApiError('network'), 'Não foi possível registrar a medição. Tente de novo.'],
  ])('%s shows "%s" and keeps the form filled', async (_name, error, message) => {
    create.mockRejectedValue(error);
    await open();
    await type('Peso (kg)', '72,5');
    await type('Cintura (cm, opcional)', '80');

    await save();

    expect(await screen.findByText(message)).toBeTruthy();
    expect(onRegistered).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Peso (kg)').props.value).toBe('72,5');
    expect(screen.getByLabelText('Cintura (cm, opcional)').props.value).toBe('80');
    expect(screen.getByRole('button', { name: 'Salvar medição' }).props.accessibilityState.disabled).toBe(false);
  });

  it('a new attempt clears the old server message and can succeed', async () => {
    create.mockRejectedValueOnce(new AppApiError('network')).mockResolvedValue(undefined);
    await open();
    await type('Peso (kg)', '72');
    await save();
    expect(await screen.findByText('Não foi possível registrar a medição. Tente de novo.')).toBeTruthy();

    await save();

    expect(onRegistered).toHaveBeenCalledWith('Medição registrada.');
    expect(screen.queryByText('Não foi possível registrar a medição. Tente de novo.')).toBeNull();
  });

  it('writes nothing of the values to the logs or the local database', async () => {
    create.mockRejectedValue(new AppApiError('network'));
    const spies = (['log', 'warn', 'error', 'info'] as const).map((method) => jest.spyOn(console, method).mockImplementation());
    await open();
    await type('Peso (kg)', '71,123');
    await save();
    await screen.findByText('Não foi possível registrar a medição. Tente de novo.');

    expect(JSON.stringify(spies.flatMap((spy) => spy.mock.calls))).not.toMatch(/71[.,]123/);
    expect(JSON.stringify(await mockDb.all('SELECT * FROM response_cache'))).not.toMatch(/71[.,]123/);
    spies.forEach((spy) => spy.mockRestore());
  });
});

describe('MeasurementForm theme (EVO-21)', () => {
  it('takes colors from the theme tokens: no literal color in the source', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/evolution/components/measurement-form.tsx'), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/(rgb|hsl)a?\(/);
    expect(source).toContain('useTheme');
  });
});
