import { localIsoDate } from '@/features/training/domain/dates';
import fs from 'fs';
import path from 'path';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo, Alert, TextInput } from 'react-native';

import { EditMeasurementForm, MeasurementForm } from '@/features/evolution/components/measurement-form';
import { isOnline, useIsOnline } from '@/features/training/connectivity';
import { AppApiError } from '@/services/api/errors';
import {
  createMeasurement,
  deleteMeasurement,
  updateMeasurement,
  type Measurement,
} from '@/services/endpoints/body-composition';
import { migrate } from '@/services/local-store/migrations';

import { createSqliteDb, type TestDb } from '../support/sqlite-db';
import { unrefQueryTimers } from '../support/unref-query-timers';

/** The day the native picker is showing. */
const chosenDate = () => localIsoDate(screen.getByTestId('date-picker').props.value);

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
  updateMeasurement: jest.fn(),
  deleteMeasurement: jest.fn(),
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
const MORE = 'Outra data, gordura, cintura e bioimpedância';
const quick = (last: { weight: number; date: string } | null = null) =>
  render(<MeasurementForm onRegistered={onRegistered} onCancel={onCancel} last={last} />, { wrapper });
/** The form with every field, as most of these cases need. */
const open = async () => {
  const view = await quick();
  await fireEvent.press(screen.getByRole('button', { name: MORE }));
  return view;
};
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const submit = () => screen.getByRole('button', { name: /^Salvar/ });
const save = () => fireEvent.press(submit());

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

    expect(chosenDate()).toBe('2026-12-06');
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

    expect(chosenDate()).toBe('2026-12-06');
  });

  it('"Fechar" closes without calling the API', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
  });
});

describe('MeasurementForm touch targets (EVO-21)', () => {
  it('"Fechar" has a target of at least 44 pt', async () => {
    await open();

    expect(screen.getByRole('button', { name: 'Fechar' })).toHaveStyle({ height: 44, width: 44 });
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
  ])('%s = "%s" shows "%s" next to the field and does not send', async (label, value, message) => {
    await open();
    if (label !== 'Peso (kg)') await type('Peso (kg)', '72');
    await type(label, value);

    await save();

    expect(screen.getByText(message)).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
    expect(onRegistered).not.toHaveBeenCalled();
  });

  it('a future day that reaches the form shows "A data não pode ser futura." and does not send', async () => {
    await open();
    await type('Peso (kg)', '72');
    await fireEvent(screen.getByTestId('date-picker'), 'valueChange', {}, new Date(2026, 11, 7));

    await save();

    expect(screen.getByText('A data não pode ser futura.')).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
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
    expect(submit().props.accessibilityState.disabled).toBe(true);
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
    expect(submit().props.accessibilityState).toMatchObject({ busy: true });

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
    expect(submit().props.accessibilityState.disabled).toBe(false);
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

const stored: Measurement = {
  id: 9,
  measurement_date: '2026-12-01',
  weight: 72.5,
  body_fat_percentage: 18.2,
  muscle_mass: 33.1,
  waist_circumference: 80,
};

describe('EditMeasurementForm (ECL-08..14)', () => {
  const update = jest.mocked(updateMeasurement);
  const erase = jest.mocked(deleteMeasurement);
  const onDone = jest.fn();
  let alert: jest.SpyInstance;

  const edit = (measurement: Measurement = stored, gone = false) =>
    render(<EditMeasurementForm measurement={measurement} gone={gone} onDone={onDone} onCancel={onCancel} />, { wrapper });
  const button = (name: string) => screen.getByRole('button', { name });
  const disabled = (name: string) => button(name).props.accessibilityState.disabled;
  /** The buttons of the last alert shown. */
  const buttons = () => alert.mock.calls.at(-1)![2] as { text: string; style: string; onPress?: () => void }[];
  const confirm = () => act(async () => buttons()[1].onPress!());

  beforeEach(() => {
    for (const mock of [update, erase, onDone]) mock.mockReset();
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });
  afterEach(() => alert.mockRestore());

  it('opens filled with date, weight, fat and waist, the title and the three actions', async () => {
    await edit();

    expect(screen.getByRole('header', { name: 'Editar medição' })).toBeTruthy();
    expect(chosenDate()).toBe('2026-12-01');
    expect(screen.getByLabelText('Peso (kg)').props.value).toBe('72,5');
    expect(screen.getByLabelText('Gordura corporal (%, opcional)').props.value).toBe('18,2');
    expect(screen.getByLabelText('Cintura (cm, opcional)').props.value).toBe('80');
    expect(button('Salvar alterações')).toBeTruthy();
    expect(button('Cancelar')).toBeTruthy();
    expect(button('Excluir medição')).toHaveStyle({ borderWidth: 1 }); // the destructive variant
  });

  it('keeps "Salvar alterações" disabled until something really changes', async () => {
    await edit();
    expect(disabled('Salvar alterações')).toBe(true);

    await type('Peso (kg)', '71,5');
    expect(disabled('Salvar alterações')).toBe(false);

    await type('Peso (kg)', '72,5');
    expect(disabled('Salvar alterações')).toBe(true);
  });

  it('applies the rules of a new measurement and sends nothing', async () => {
    await edit();
    await type('Peso (kg)', '0');

    await fireEvent.press(button('Salvar alterações'));

    expect(screen.getByText('O peso deve ser maior que 0 e até 500 kg.')).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('sends once only what changed, and closes with "Medição atualizada." after the 2xx', async () => {
    const gate = deferred<void>();
    update.mockReturnValue(gate.promise);
    await edit();
    await type('Peso (kg)', '71,5');
    await type('Cintura (cm, opcional)', '');

    await fireEvent.press(button('Salvar alterações'));
    await fireEvent.press(button('Salvar alterações'));

    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(9, { weight: 71.5, bmi: null, waist_circumference: null });
    expect(button('Salvar alterações').props.accessibilityState).toMatchObject({ busy: true });
    expect(disabled('Excluir medição')).toBe(true);
    expect(disabled('Cancelar')).toBe(true);
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => {
      gate.resolve();
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith('Medição atualizada.', true);
  });

  it('asks before deleting, naming the date and the weight; "Cancelar" calls nothing', async () => {
    await edit();

    await fireEvent.press(button('Excluir medição'));

    expect(alert).toHaveBeenCalledWith(
      'Excluir medição?',
      'A medição de 01/12/2026 (72,5 kg) será apagada e não pode ser recuperada.',
      expect.anything(),
      { cancelable: true },
    );
    expect(buttons().map(({ text, style }) => [text, style])).toEqual([
      ['Cancelar', 'cancel'],
      ['Excluir', 'destructive'],
    ]);
    expect(buttons()[0].onPress).toBeUndefined();
    expect(erase).not.toHaveBeenCalled();
  });

  it('names a measurement without weight as such, and the stored values even after typing others', async () => {
    await edit({ ...stored, weight: null });
    await type('Peso (kg)', '90');

    await fireEvent.press(button('Excluir medição'));

    expect(alert.mock.calls[0][1]).toBe('A medição de 01/12/2026 (sem peso) será apagada e não pode ser recuperada.');
  });

  it('"Excluir" deletes once, shows the button busy and closes with "Medição excluída."', async () => {
    const gate = deferred<void>();
    erase.mockReturnValue(gate.promise);
    await edit();
    await fireEvent.press(button('Excluir medição'));

    await confirm();
    await confirm();

    expect(erase).toHaveBeenCalledTimes(1);
    expect(erase).toHaveBeenCalledWith(9);
    expect(button('Excluir medição').props.accessibilityState).toMatchObject({ busy: true });
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => {
      gate.resolve();
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith('Medição excluída.', true);
  });

  it('offline both actions are disabled with the reason in text', async () => {
    jest.mocked(useIsOnline).mockReturnValue(false);
    await edit();
    await type('Peso (kg)', '71');

    expect(screen.getByText('Editar e excluir precisam de internet.')).toBeTruthy();
    expect(disabled('Salvar alterações')).toBe(true);
    expect(disabled('Excluir medição')).toBe(true);
    await fireEvent.press(button('Excluir medição'));
    expect(alert).not.toHaveBeenCalled();
  });

  it.each([
    ['a failed save', 'save', new AppApiError('network'), 'Não foi possível salvar as alterações. Tente de novo.'],
    ['a 422', 'save', new AppApiError('http', { status: 422 }), 'Confira os valores informados.'],
    ['a failed delete', 'delete', new AppApiError('http', { status: 500 }), 'Não foi possível excluir a medição. Tente de novo.'],
  ])('%s keeps the form filled and says why', async (_name, action, error, message) => {
    update.mockRejectedValue(error);
    erase.mockRejectedValue(error);
    await edit();
    await type('Peso (kg)', '71');

    if (action === 'save') await fireEvent.press(button('Salvar alterações'));
    else {
      await fireEvent.press(button('Excluir medição'));
      await confirm();
    }

    expect(await screen.findByText(message)).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Peso (kg)').props.value).toBe('71');
    expect(disabled('Salvar alterações')).toBe(false);
  });

  it('a 404 closes with "Esta medição não existe mais. Atualize a lista." as a failure', async () => {
    update.mockRejectedValue(new AppApiError('http', { status: 404 }));
    await edit();
    await type('Peso (kg)', '71');

    await fireEvent.press(button('Salvar alterações'));

    expect(onDone).toHaveBeenCalledWith('Esta medição não existe mais. Atualize a lista.', false);
  });

  it('closes with the same message when the reloaded history no longer has the measurement', async () => {
    await edit(stored, true);

    expect(onDone).toHaveBeenCalledWith('Esta medição não existe mais. Atualize a lista.', false);
  });

  it('its own delete reload is not read as a vanished measurement', async () => {
    erase.mockResolvedValue(undefined);
    const view = await edit();
    await fireEvent.press(button('Excluir medição'));
    await confirm();

    await view.rerender(<EditMeasurementForm measurement={stored} gone onDone={onDone} onCancel={onCancel} />);

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith('Medição excluída.', true);
  });
});

describe('HARD-07: a refused save', () => {
  it('goes to the first refused field and says its error, and only that one while it is fixed', async () => {
    const focus = jest.spyOn(TextInput.prototype as unknown as { focus: () => void }, 'focus');
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    focus.mockClear();
    announce.mockClear();
    await open();
    await type('Peso (kg)', '0');
    await type('Cintura (cm, opcional)', '301');

    await save();

    expect((focus.mock.contexts[0] as { props: { accessibilityLabel: string } }).props.accessibilityLabel).toBe('Peso (kg)');
    expect(announce).toHaveBeenCalledTimes(1);

    await type('Peso (kg)', '70');

    expect(announce).toHaveBeenCalledTimes(1);
    await type('Peso (kg)', '0');
    await save();

    // The same refusal as before is spoken again after a correction.
    expect(announce).toHaveBeenCalledTimes(2);
  });
});

describe('UXS-32, UXS-33: the weight first', () => {
  const last = { weight: 62, date: '2026-12-01' };
  const press = async (name: string | RegExp) => act(async () => fireEvent.press(screen.getByRole('button', { name })));

  it('starts from the last weight, with nothing else to fill', async () => {
    await quick(last);

    expect(screen.getByLabelText('Peso (kg)').props.value).toBe('62');
    expect(screen.getByText('Hoje, 06/12 · último: 62,0 kg em 01/12')).toBeTruthy();
    expect(screen.queryByText('Cintura (cm, opcional)')).toBeNull();
    expect(screen.queryByTestId('date-field')).toBeNull();
    expect(screen.getByRole('button', { name: 'Salvar 62 kg' })).toBeTruthy();
  });

  it('"−" and "+" change 0,1 kg and are off without a weight', async () => {
    await quick(last);

    await press('Aumentar 0,1 kg');
    expect(screen.getByLabelText('Peso (kg)').props.value).toBe('62,1');
    await press('Diminuir 0,1 kg');
    await press('Diminuir 0,1 kg');
    expect(screen.getByLabelText('Peso (kg)').props.value).toBe('61,9');

    await type('Peso (kg)', '');
    expect(screen.getByRole('button', { name: 'Aumentar 0,1 kg' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('asks a second tap for the same weight, then sends it once', async () => {
    create.mockResolvedValue(undefined);
    await quick(last);

    await press('Salvar 62 kg');
    expect(screen.getByText('É o mesmo peso de 01/12. Toque de novo para confirmar.')).toBeTruthy();
    expect(create).not.toHaveBeenCalled();

    await press('Salvar 62 kg');
    expect(create).toHaveBeenCalledWith({ measurement_date: '2026-12-06', weight: 62 });
  });

  it('sends a changed weight at once', async () => {
    create.mockResolvedValue(undefined);
    await quick(last);

    await type('Peso (kg)', '63');
    await press('Salvar 63 kg');

    expect(create).toHaveBeenCalledWith({ measurement_date: '2026-12-06', weight: 63 });
  });

  it('sends the same weight at once when another field was filled', async () => {
    create.mockResolvedValue(undefined);
    await quick(last);
    await press(MORE);
    await type('Cintura (cm, opcional)', '80');

    await press('Salvar 62 kg');

    expect(create).toHaveBeenCalledTimes(1);
  });
});
