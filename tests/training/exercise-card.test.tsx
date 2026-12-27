import fs from 'fs';
import path from 'path';

import { DEFAULT_SETTINGS, useSettings } from '@/features/settings/store';
import { palette } from '@/theme/tokens';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Alert, StyleSheet } from 'react-native';

import { ExerciseCard } from '@/features/training/components/exercise-card';
import { useExerciseDraft } from '@/features/training/draft-store';
import { playRestSound } from '@/features/training/rest-sound';
import type { ExerciseStatus } from '@/features/training/domain/exercise-status';
import type { DayExercise } from '@/services/endpoints/diary';

jest.mock('@/features/training/draft-store', () => ({ useExerciseDraft: jest.fn() }));
jest.mock('expo-router', () => ({ useIsFocused: () => true }));
jest.mock('@/features/training/rest-sound', () => ({ playRestSound: jest.fn(() => Promise.resolve()) }));
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => true, isOnline: () => true }));

const exercise: DayExercise = {
  id: 11,
  exercise_name: 'Supino reto',
  category: 'Peito',
  details: '3x12 60seg',
  weight: '40kg',
  last_session_weight: '37.5kg',
  last_session_date: '2026-11-27',
  planned_sets: 3,
  planned_reps: '12',
  urls: ['https://example.com/v', 'http://example.com/insecure'],
  order: 1,
};
const pyramid: DayExercise = { ...exercise, id: 12, weight: '10-20-30kg', planned_reps: '15-12-10', planned_sets: 3 };

type Draft = {
  pendingElsewhere: boolean;
  loads: string[];
  checked: boolean[];
  dirty: boolean;
  status: ExerciseStatus;
  saveError: string | null;
  concluded: boolean;
  removing: boolean;
  workoutConcluded: boolean;
  skipped: string | null;
  held: boolean;
};
const actions = {
  setLoad: jest.fn(),
  setAllLoads: jest.fn(),
  toggleSet: jest.fn(),
  conclude: jest.fn(),
  unmark: jest.fn(),
  retry: jest.fn(),
  discard: jest.fn(),
  release: jest.fn(),
  setChecks: jest.fn(),
  undoCheckAll: jest.fn(),
};
function draft(overrides: Partial<Draft> = {}) {
  jest.mocked(useExerciseDraft).mockReturnValue({
    loads: ['40', '40', '40'],
    checked: [false, false, false],
    dirty: false,
    status: 'not_done',
    saveError: null,
    concluded: (overrides.status ?? 'not_done') !== 'not_done',
    removing: false,
    workoutConcluded: false,
    skipped: null,
    held: false,
    pendingElsewhere: false,
    ...overrides,
    ...actions,
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  Object.values(actions).forEach((fn) => fn.mockReset());
  actions.conclude.mockResolvedValue({ ok: true });
  actions.toggleSet.mockResolvedValue(undefined);
  actions.discard.mockResolvedValue(true);
  actions.setChecks.mockResolvedValue(undefined);
  actions.undoCheckAll.mockResolvedValue({ ok: true });
  draft();
});
afterEach(() => jest.useRealTimers());

describe('TRAIN-04: what the card shows', () => {
  it('shows name, category, details and the last session with its date inside "Anterior", without a suggested load', async () => {
    await render(<ExerciseCard exercise={exercise} />);

    expect(screen.getByText('Supino reto')).toBeTruthy();
    expect(screen.getByText('Peito')).toBeTruthy();
    expect(screen.getByText('3x12 60seg')).toBeTruthy();
    expect(screen.queryByText(/Sugerido/)).toBeNull();
    expect(screen.getByLabelText('Anterior: 37,5 kg em 27/11')).toBeTruthy();
    expect(screen.queryByText(/Última sessão/)).toBeNull();
  });

  it('SETLAY-20: writes the prescription without the "Obs:" label', async () => {
    await render(<ExerciseCard exercise={{ ...exercise, details: 'Series: 3 | Reps: 12 | Descanso: 60s | Obs: Referencia ciclo anterior: 45kg' }} />);

    expect(screen.getByText('Series: 3 | Reps: 12 | Descanso: 60s | Referencia ciclo anterior: 45kg')).toBeTruthy();
    expect(screen.queryByText(/Obs/)).toBeNull();
  });

  it('shows no suggested load for a pyramid either', async () => {
    draft({ loads: ['10', '20', '30'] });
    await render(<ExerciseCard exercise={pyramid} />);

    expect(screen.queryByText(/Sugerido/)).toBeNull();
  });

  it('omits the last session when the server sent none', async () => {
    await render(<ExerciseCard exercise={{ ...exercise, weight: null, last_session_weight: null, last_session_date: null, category: null, details: null }} />);

    expect(screen.getByLabelText('Anterior: sem registro')).toBeTruthy();
  });

  it('shows the last session weight without a date when there is none', async () => {
    await render(<ExerciseCard exercise={{ ...exercise, last_session_date: null }} />);

    expect(screen.getByLabelText('Anterior: 37,5 kg')).toBeTruthy();
  });

  it('shows the status badge of the exercise and the video links', async () => {
    draft({ status: 'pending' });
    await render(<ExerciseCard exercise={exercise} />);

    expect(screen.getByText('Pendente de envio')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Abrir vídeo' })).toHaveLength(1);
  });
});

describe('TRAIN-05: entries and checks', () => {
  it('SINGLE-01: without a pyramid there is one load entry and one check per planned set', async () => {
    await render(<ExerciseCard exercise={exercise} />);

    expect(screen.getAllByLabelText('Carga (kg)')).toHaveLength(1);
    expect(screen.queryByLabelText(/^Carga da série/)).toBeNull();
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  });

  it('SINGLE-03: typing and the − and + buttons reach setAllLoads, never setLoad', async () => {
    draft({ loads: ['40', '40', '40'] });
    await render(<ExerciseCard exercise={exercise} />);

    await fireEvent.changeText(screen.getByLabelText('Carga (kg)'), '42');
    await fireEvent.press(screen.getByRole('button', { name: 'Aumentar carga em 2,5 kg' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Diminuir carga em 2,5 kg' }));

    expect(actions.setAllLoads.mock.calls).toEqual([['42'], ['42,5'], ['37,5']]);
    expect(actions.setLoad).not.toHaveBeenCalled();
  });

  it('with a pyramid: one load entry per set and one check per value', async () => {
    draft({ loads: ['10', '20', '30'], checked: [false, false, false] });
    await render(<ExerciseCard exercise={pyramid} />);

    expect(screen.getByLabelText('Repetição 1, carga em kg')).toBeTruthy();
    expect(screen.getByLabelText('Repetição 2, carga em kg')).toBeTruthy();
    expect(screen.getByLabelText('Repetição 3, carga em kg')).toBeTruthy();
    expect(screen.queryByLabelText(/^Carga da série/)).toBeNull();
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  });

  it('SETROW-03: a pyramid types into one entry by index and has no + and - buttons', async () => {
    draft({ loads: ['10', '20', '30'] });
    await render(<ExerciseCard exercise={pyramid} />);

    await fireEvent.changeText(screen.getByLabelText('Repetição 2, carga em kg'), '22');

    expect(actions.setLoad).toHaveBeenCalledTimes(1);
    expect(actions.setLoad).toHaveBeenCalledWith(1, '22');
    expect(screen.queryByLabelText(/aumentar|diminuir/)).toBeNull();
  });

  it('TRAIN-09: tapping a check toggles that set', async () => {
    await render(<ExerciseCard exercise={exercise} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 2' }));

    expect(actions.toggleSet).toHaveBeenCalledWith(1);
  });

  it('reflects the checked sets of the draft', async () => {
    draft({ checked: [true, false, false] });
    await render(<ExerciseCard exercise={exercise} />);

    expect(screen.getByRole('checkbox', { name: 'Série 1' }).props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByRole('checkbox', { name: 'Série 2' }).props.accessibilityState).toMatchObject({ checked: false });
  });
});

describe('SETROW-08: Anterior in the card', () => {
  it('SINGLE-01: shows the load of the last session once, and all of them in order when they differ', async () => {
    await render(<ExerciseCard exercise={{ ...exercise, last_session_weight: '30-32.5-35kg' }} />);

    expect(screen.getByLabelText('Anterior: 30-32,5-35 kg em 27/11')).toBeTruthy();
  });

  it('SETROW-08: a pyramid shows the load of the last session beside each field', async () => {
    draft({ loads: ['10', '20', '30'] });
    await render(<ExerciseCard exercise={{ ...pyramid, last_session_weight: '30-32.5-35kg' }} />);

    expect(screen.getByLabelText('Anterior: 30 kg')).toBeTruthy();
    expect(screen.getByLabelText('Anterior: 32,5 kg')).toBeTruthy();
    expect(screen.getByLabelText('Anterior: 35 kg')).toBeTruthy();
  });

  it('repeats a single load and shows a dash for an exercise never done', async () => {
    const view = await render(<ExerciseCard exercise={exercise} />);
    expect(screen.getAllByLabelText('Anterior: 37,5 kg em 27/11')).toHaveLength(1);

    await view.rerender(<ExerciseCard exercise={{ ...exercise, last_session_weight: null, last_session_date: null }} />);

    expect(screen.getAllByLabelText('Anterior: sem registro')).toHaveLength(1);
  });

  it('shows a dash when the count of the last session does not match the sets', async () => {
    await render(<ExerciseCard exercise={{ ...exercise, last_session_weight: '30-32.5kg' }} />);

    expect(screen.getAllByLabelText('Anterior: sem registro')).toHaveLength(1);
  });
});

describe('SETROW-04: an invalid load blocks the correction too', () => {
  it('"Salvar alteração" is disabled while a load is invalid', async () => {
    draft({ status: 'saved', dirty: true, loads: ['40', 'abc', '40'] });
    await render(<ExerciseCard exercise={exercise} />);

    const save = screen.getByRole('button', { name: 'Salvar alteração' });
    expect(save.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(save);
    expect(actions.conclude).not.toHaveBeenCalled();
  });
});

describe('TRAIN-45, TRAIN-48: rest after a set', () => {
  beforeEach(() => useSettings.setState({ values: { appearance: 'system', rest_timer_enabled: true } }));
  afterEach(() => useSettings.setState({ values: DEFAULT_SETTINGS }));

  it('ticking a set that is not the last starts the rest from details', async () => {
    await render(<ExerciseCard exercise={exercise} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 1' }));

    expect(screen.getByText('01:00')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));
    expect(screen.queryByText('01:00')).toBeNull();
  });

  it('NEXT-01: the tick that concludes the exercise starts no rest', async () => {
    draft({ checked: [false, true, true] });
    await render(<ExerciseCard exercise={exercise} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 1' }));

    expect(screen.queryByText('01:00')).toBeNull();
  });

  it('SETLAY-12: tapping the number of a pyramid toggles that set and starts the rest', async () => {
    await render(<ExerciseCard exercise={{ ...pyramid, details: 'Series: 3 | Reps: 15-12-10 | 90seg' }} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 2' }));

    expect(actions.toggleSet).toHaveBeenCalledWith(1);
    expect(screen.getByText('01:30')).toBeTruthy();
  });

  it('SETLAY-21: the rest is still read when the details carry an observation', async () => {
    await render(<ExerciseCard exercise={{ ...exercise, details: 'Series: 3 | 90seg | Obs: leve' }} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 1' }));

    expect(screen.getByText('01:30')).toBeTruthy();
  });

  it.each([
    ['Series: 3 | Reps: 12 | Descanso: 60s | Obs: Referencia ciclo anterior: 45kg', '01:00'],
    ['3 Séries, 12 Repetições, 2min de Descanso', '02:00'],
  ])('TRAIN-44: the rest written as "%s" counts down', async (details, clock) => {
    await render(<ExerciseCard exercise={{ ...exercise, details }} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 1' }));

    expect(screen.getByText(clock)).toBeTruthy();
  });

  it('ticking the last set starts no rest', async () => {
    await render(<ExerciseCard exercise={exercise} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 3' }));

    expect(screen.queryByRole('button', { name: 'Pular' })).toBeNull();
  });

  it('unticking a set starts no rest', async () => {
    draft({ checked: [true, false, false] });
    await render(<ExerciseCard exercise={exercise} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 1' }));

    expect(screen.queryByRole('button', { name: 'Pular' })).toBeNull();
  });

  it('an exercise without rest in details starts no rest', async () => {
    await render(<ExerciseCard exercise={{ ...exercise, details: '3x12' }} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 1' }));

    expect(screen.queryByRole('button', { name: 'Pular' })).toBeNull();
  });
});

describe('CONF-06: the rest timer is off by default', () => {
  it('ticking a set starts no rest', async () => {
    await render(<ExerciseCard exercise={exercise} />);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Série 1' }));

    expect(screen.queryByRole('button', { name: 'Pular' })).toBeNull();
    expect(actions.toggleSet).toHaveBeenCalledWith(0);
  });
});

describe('TRAIN-08, TRAIN-12: concluding', () => {
  it('"Concluir exercício" is disabled while a load is invalid and does not conclude', async () => {
    draft({ loads: ['abc', '40', '40'], checked: [true, true, true] });
    await render(<ExerciseCard exercise={exercise} />);

    const button = screen.getByRole('button', { name: 'Concluir exercício' });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByText('Carga: informe uma carga válida (0 a 999 kg).')).toBeTruthy();
    await fireEvent.press(button);

    expect(actions.conclude).not.toHaveBeenCalled();
  });

  it('is disabled when only one of the pyramid loads is invalid', async () => {
    draft({ loads: ['10', '1000', '30'], checked: [true, true, true] });
    await render(<ExerciseCard exercise={pyramid} />);

    expect(screen.getByRole('button', { name: 'Concluir exercício' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('with valid loads (empty is bodyweight) it calls conclude without asking to confirm it', async () => {
    draft({ loads: ['', '', ''], checked: [true, true, true] });
    await render(<ExerciseCard exercise={exercise} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Concluir exercício' }));

    expect(actions.conclude).toHaveBeenCalledWith(false);
  });

  it('TRAIN-19: shows the local save error', async () => {
    draft({ saveError: 'Não foi possível guardar no aparelho. Não feche o app.' });
    await render(<ExerciseCard exercise={exercise} />);

    expect(screen.getByText('Não foi possível guardar no aparelho. Não feche o app.')).toBeTruthy();
  });
});

describe('partial-finish: the last one of the workout goes to the summary (PART-09)', () => {
  it('a held conclusion asks nothing on the card and tells the screen', async () => {
    actions.conclude.mockResolvedValue({ ok: false, reason: 'confirm', total: 8 });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const onConcluded = jest.fn();
    draft({ checked: [true, true, true] });
    await render(<ExerciseCard exercise={exercise} onConcluded={onConcluded} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Concluir exercício' }));

    expect(onConcluded).toHaveBeenCalledTimes(1);
    expect(alert).not.toHaveBeenCalled();
    expect(actions.conclude).toHaveBeenCalledTimes(1);
    alert.mockRestore();
  });

  it('while held it shows as concluded, says it is not confirmed and can be unmarked without the server', async () => {
    draft({ held: true });
    await render(<ExerciseCard exercise={exercise} />);

    expect(screen.getByText('Concluído')).toBeTruthy();
    expect(screen.getByText('Falta confirmar no resumo do treino.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Concluir exercício' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Desmarcar exercício' }));
    expect(actions.release).toHaveBeenCalled();
    expect(actions.unmark).not.toHaveBeenCalled();
  });
});

describe('NEXT-01, NEXT-07: the last tick concludes', () => {
  const tick = async (set: number) => fireEvent.press(screen.getByRole('checkbox', { name: `Série ${set}` }));

  it.each([
    ['in order', [true, true, false], 3],
    ['out of order', [false, true, true], 1],
  ])('ticking the only open set (%s) concludes it and tells the screen', async (_name, checked, set) => {
    draft({ checked: checked as boolean[] });
    const onConcluded = jest.fn();
    await render(<ExerciseCard exercise={exercise} onConcluded={onConcluded} />);

    await tick(set);

    expect(actions.toggleSet).toHaveBeenCalledWith(set - 1);
    expect(actions.conclude).toHaveBeenCalledWith(false);
    expect(onConcluded).toHaveBeenCalledTimes(1);
  });

  it('with another set still open nothing is concluded', async () => {
    draft({ checked: [true, false, false] });
    await render(<ExerciseCard exercise={exercise} />);

    await tick(2);

    expect(actions.conclude).not.toHaveBeenCalled();
  });

  it('unticking concludes nothing', async () => {
    draft({ checked: [true, true, true] });
    await render(<ExerciseCard exercise={exercise} />);

    await tick(3);

    expect(actions.conclude).not.toHaveBeenCalled();
  });

  it('NEXT-07: on an exercise already concluded the tick neither concludes nor moves', async () => {
    draft({ checked: [true, true, false], status: 'saved' });
    const onConcluded = jest.fn();
    await render(<ExerciseCard exercise={exercise} onConcluded={onConcluded} />);

    await tick(3);

    expect(actions.conclude).not.toHaveBeenCalled();
    expect(onConcluded).not.toHaveBeenCalled();
  });

  it('an invalid load stops the conclusion by the tick', async () => {
    draft({ loads: ['abc', 'abc', 'abc'], checked: [true, true, false] });
    await render(<ExerciseCard exercise={exercise} />);

    await tick(3);

    expect(actions.conclude).not.toHaveBeenCalled();
  });

  it('a conclusion that fails to be saved does not move', async () => {
    draft({ checked: [true, true, true] });
    actions.conclude.mockResolvedValue({ ok: false, reason: 'save' });
    const onConcluded = jest.fn();
    await render(<ExerciseCard exercise={exercise} onConcluded={onConcluded} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Concluir exercício' }));

    expect(onConcluded).not.toHaveBeenCalled();
  });
});

describe('PART-10: a skipped exercise is only shown', () => {
  it.each([
    ['pain', 'Não feito · Dor'],
    ['', 'Não feito'],
  ])('with reason "%s" it says "%s", with no button and no typing', async (skipped, label) => {
    draft({ skipped, status: 'saved', loads: ['', '', ''], workoutConcluded: true });
    await render(<ExerciseCard exercise={exercise} />);

    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.queryByText('Concluído')).toBeNull();
    for (const name of ['Concluir exercício', 'Desmarcar exercício', 'Salvar alteração']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    const field = screen.getByLabelText('Carga (kg)');
    expect(field.props.editable).toBe(false);
    expect(field.props.accessibilityState).toMatchObject({ disabled: true });
    for (const box of screen.getAllByRole('checkbox')) expect(box.props.accessibilityState).toMatchObject({ disabled: true });
    for (const name of ['Diminuir carga em 2,5 kg', 'Aumentar carga em 2,5 kg']) {
      expect(screen.getByRole('button', { name }).props.accessibilityState).toMatchObject({ disabled: true });
    }
  });

  it('a pyramid is locked too', async () => {
    draft({ skipped: '', status: 'saved' });
    await render(<ExerciseCard exercise={pyramid} />);

    for (const set of [1, 2, 3]) expect(screen.getByLabelText(`Repetição ${set}, carga em kg`).props.editable).toBe(false);
  });
});

describe('TOG-01, TOG-02, TOG-07, TOG-08, TOG-13, TOG-14, TOG-15: yes or no', () => {
  const names = () => screen.queryAllByRole('button', { name: /^(Desmarcar|Concluir exercício|Salvar)/ }).map((node) => node.props.accessibilityLabel);

  it('UXS-05: not concluded says no "Não concluído" and offers no "Desmarcar"', async () => {
    await render(<ExerciseCard exercise={exercise} />);

    expect(screen.queryByText('Não concluído')).toBeNull();
    expect(names()).toEqual([]);
  });

  it.each<[ExerciseStatus, string]>([
    ['pending', 'Pendente de envio'],
    ['sending', 'Enviando…'],
    ['saved', 'Salvo no servidor'],
  ])('concluded and %s: green "Concluído", "%s" below and "Desmarcar exercício"', async (status, detail) => {
    draft({ status });
    await render(<ExerciseCard exercise={exercise} />);

    expect(screen.getByText('Concluído').props.style).toContainEqual({ color: palette.light.success });
    expect(screen.getByText(detail)).toBeTruthy();
    expect(names()).toEqual(['Desmarcar exercício']);
  });

  it('"Desmarcar exercício" is disabled while sending or being removed', async () => {
    draft({ status: 'sending' });
    const view = await render(<ExerciseCard exercise={exercise} />);
    const disabled = () => screen.getByRole('button', { name: 'Desmarcar exercício' }).props.accessibilityState.disabled;
    expect(disabled()).toBe(true);

    draft({ status: 'saved', removing: true });
    await view.rerender(<ExerciseCard exercise={{ ...exercise }} />);
    expect(disabled()).toBe(true);
  });

  it('a changed concluded exercise stays "Concluído" and offers "Salvar alteração"', async () => {
    draft({ dirty: true, concluded: true });
    await render(<ExerciseCard exercise={exercise} />);

    expect(screen.getByText('Concluído')).toBeTruthy();
    expect(screen.getByText('Alterado: toque em Salvar alteração')).toBeTruthy();
    expect(names()).toEqual(['Desmarcar exercício', 'Salvar alteração']);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alteração' }));
    expect(actions.conclude).toHaveBeenCalledTimes(1);
  });

  it('a concluded workout offers no "Desmarcar exercício"', async () => {
    draft({ status: 'saved', workoutConcluded: true });
    await render(<ExerciseCard exercise={exercise} />);

    expect(names()).toEqual([]);
  });
});

describe('TOG-04 to TOG-06: the result of unmarking', () => {
  const press = async (result: unknown, onUnmarked = jest.fn()) => {
    actions.unmark.mockResolvedValue(result);
    draft({ status: 'saved' });
    await render(<ExerciseCard exercise={exercise} onUnmarked={onUnmarked} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Desmarcar exercício' }));
    return onUnmarked;
  };

  it.each([
    ['offline', 'Precisa de internet para desmarcar.'],
    ['failed', 'Não foi possível desmarcar. Tente de novo.'],
    ['concluded', 'Este treino já foi concluído.'],
  ])('%s says "%s"', async (reason, message) => {
    const onUnmarked = await press({ ok: false, reason });

    expect(screen.getByText(message)).toBeTruthy();
    expect(onUnmarked).not.toHaveBeenCalled();
  });

  it('a success tells the screen', async () => {
    const onUnmarked = await press({ ok: true });

    expect(onUnmarked).toHaveBeenCalledTimes(1);
  });
});

describe('TRAIN-29 to TRAIN-31: needs attention', () => {
  it('shows the message with "Tentar de novo" and "Descartar" wired to the draft actions', async () => {
    draft({ status: 'attention' });
    const onUnmarked = jest.fn();
    await render(<ExerciseCard exercise={exercise} onUnmarked={onUnmarked} />);

    expect(screen.getByText('Este exercício não pôde ser salvo. Toque para tentar de novo.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await fireEvent.press(screen.getByRole('button', { name: 'Descartar' }));
    // Nothing is erased before the student confirms (HARD-07, WCAG 3.3.4).
    expect(actions.discard).not.toHaveBeenCalled();
    await act(async () => alert.mock.calls[0][2]?.find((button) => button.text === 'Descartar')?.onPress?.());

    expect(actions.retry).toHaveBeenCalledTimes(1);
    expect(actions.discard).toHaveBeenCalledTimes(1);
    expect(onUnmarked).toHaveBeenCalledTimes(1); // TOG-09: the day is read again
  });

  it.each<ExerciseStatus>(['not_done', 'pending', 'sending', 'saved'])('%s shows neither', async (status) => {
    draft({ status });
    await render(<ExerciseCard exercise={exercise} />);

    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Descartar' })).toBeNull();
  });
});

describe('VID-02, VID-04, VID-11: the video inside the card', () => {
  const withVideo: DayExercise = { ...exercise, urls: ['https://youtu.be/dQw4w9WgXcQ'] };

  /** Depth-first position of the first node whose testID or accessibility label matches. */
  function position(match: (props: Record<string, unknown>) => boolean): number {
    let found = -1;
    let counter = 0;
    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object' || found >= 0) return;
      const { props, children } = node as { props?: Record<string, unknown>; children?: unknown[] };
      if (props && match(props)) found = counter;
      counter += 1;
      children?.forEach(walk);
    };
    [screen.toJSON()].flat().forEach(walk);
    return found;
  }

  it('UXS-04: the video is a small "Vídeo" button beside the name, with no 16:9 area', async () => {
    await render(<ExerciseCard exercise={withVideo} />);

    const button = screen.getByRole('button', { name: 'Ver vídeo' });
    expect(StyleSheet.flatten(button.props.style).aspectRatio).toBeUndefined();
    expect(screen.getByText('Vídeo')).toBeTruthy();
    const name = position((props) => props.accessibilityRole === 'header');
    expect(position((props) => props.accessibilityLabel === 'Ver vídeo')).toBeGreaterThan(name);
  });

  it('UXS-04 / SETROW-22: an https address that is not YouTube is named "Abrir vídeo" for the screen reader', async () => {
    await render(<ExerciseCard exercise={{ ...exercise, urls: ['https://example.com/v'] }} />);

    expect(screen.getByRole('button', { name: 'Abrir vídeo' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ver vídeo' })).toBeNull();
  });

  it('SETROW-23: without a valid video there is no area and no space reserved', async () => {
    await render(<ExerciseCard exercise={{ ...exercise, urls: ['http://example.com/insecure'] }} />);

    expect(screen.queryByRole('button', { name: /vídeo/ })).toBeNull();
    expect(screen.getByText('Supino reto')).toBeTruthy();
  });

  it('SETROW-21: tapping the area plays the video in it and leaves "Fechar vídeo"', async () => {
    await render(<ExerciseCard exercise={withVideo} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    expect(screen.getAllByTestId('youtube-player')).toHaveLength(1);
    expect(screen.queryByText('Ver vídeo')).toBeNull();
    expect(screen.getByRole('button', { name: 'Fechar vídeo' })).toBeTruthy();
  });

  it('VID-02: the player comes before the load entries', async () => {
    await render(<ExerciseCard exercise={withVideo} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    const video = position((props) => props.testID === 'youtube-player');
    const load = position((props) => props.accessibilityLabel === 'Carga (kg)');
    expect(video).toBeGreaterThanOrEqual(0);
    expect(load).toBeGreaterThanOrEqual(0);
    expect(video).toBeLessThan(load);
  });

  it('VID-02: the video buttons also come before the load entries', async () => {
    await render(<ExerciseCard exercise={withVideo} />);

    const button = position((props) => props.accessibilityLabel === 'Ver vídeo');
    const load = position((props) => props.accessibilityLabel === 'Carga (kg)');
    expect(button).toBeGreaterThanOrEqual(0);
    expect(button).toBeLessThan(load);
  });

  it('VID-11: opening and closing the video keeps the loads and the checked sets as they were', async () => {
    draft({ loads: ['42,5'], checked: [true, false, false] });
    await render(<ExerciseCard exercise={withVideo} />);
    const loadBefore = screen.getByLabelText('Carga (kg)').props.value;
    const checksBefore = screen.getAllByRole('checkbox').map((box) => box.props.accessibilityState?.checked);

    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar vídeo' }));

    expect(screen.getByLabelText('Carga (kg)').props.value).toBe(loadBefore);
    expect(loadBefore).toBe('42,5');
    expect(screen.getAllByRole('checkbox').map((box) => box.props.accessibilityState?.checked)).toEqual(checksBefore);
    expect(actions.setLoad).not.toHaveBeenCalled();
    expect(actions.toggleSet).not.toHaveBeenCalled();
    expect(actions.discard).not.toHaveBeenCalled();
    expect(actions.conclude).not.toHaveBeenCalled();
  });

  it('VID-04: active={false} closes the open video', async () => {
    const view = await render(<ExerciseCard exercise={withVideo} active />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));
    expect(screen.getByTestId('youtube-player')).toBeTruthy();

    await view.rerender(<ExerciseCard exercise={withVideo} active={false} />);

    expect(screen.queryByTestId('youtube-player')).toBeNull();
  });

  it('VID-04: active defaults to true', async () => {
    await render(<ExerciseCard exercise={withVideo} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    expect(screen.getByTestId('youtube-player')).toBeTruthy();
  });
});

it('colors come only from the theme (no hexadecimal in the file)', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/exercise-card.tsx'), 'utf8');

  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  expect(source).toContain('useTheme');
});


describe('HARD-07: the result of sending is heard', () => {
  const spoken = () => jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions);
  beforeEach(() => spoken().mockClear());

  it('says nothing for a state the student did not just send', async () => {
    draft({ status: 'saved' });
    await render(<ExerciseCard exercise={exercise} />);

    expect(spoken()).not.toHaveBeenCalled();
  });

  it('after concluding says the state with the exercise name, queued, and not the passing "Enviando…"', async () => {
    draft({ checked: [true, true, true] });
    const view = await render(<ExerciseCard exercise={exercise} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Concluir exercício' }));
    for (const status of ['pending', 'sending', 'saved'] as const) {
      draft({ status });
      await view.rerender(<ExerciseCard exercise={exercise} />);
    }

    expect(spoken().mock.calls).toEqual([
      [`${exercise.exercise_name}: Pendente de envio`, { queue: true }],
      [`${exercise.exercise_name}: Salvo no servidor`, { queue: true }],
    ]);
  });
});

it('HARD-07: the result of "Tentar de novo" is heard too', async () => {
  const spoken = jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions);
  spoken.mockClear();
  draft({ status: 'attention' });
  const view = await render(<ExerciseCard exercise={exercise} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
  draft({ status: 'saved' });
  await view.rerender(<ExerciseCard exercise={exercise} />);

  expect(spoken).toHaveBeenCalledWith(`${exercise.exercise_name}: Salvo no servidor`, { queue: true });
});

describe('UXS-01, UXS-02, UXS-06, UXS-36, UXS-37: one main button', () => {
  const press = async (name: string) => act(async () => fireEvent.press(screen.getByRole('button', { name })));

  it('UXS-01: says the next open set and ticks it', async () => {
    draft({ checked: [true, false, false] });
    await render(<ExerciseCard exercise={exercise} />);

    await press('Concluir série 2 de 3');

    expect(actions.toggleSet.mock.calls).toEqual([[1]]);
    expect(screen.queryByRole('button', { name: 'Concluir exercício' })).toBeNull();
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  });

  it('UXS-01: the last open set by the main button concludes', async () => {
    draft({ checked: [true, true, false] });
    const onConcluded = jest.fn();
    await render(<ExerciseCard exercise={exercise} onConcluded={onConcluded} />);

    await press('Concluir série 3 de 3');

    expect(actions.conclude).toHaveBeenCalledWith(false);
    expect(onConcluded).toHaveBeenCalledTimes(1);
  });

  it.each([
    [true, 'Próximo exercício'],
    [false, 'Ver resumo'],
  ])('UXS-02: concluded with pending elsewhere %s shows "%s"', async (pendingElsewhere, label) => {
    draft({ status: 'saved', pendingElsewhere });
    const onAdvance = jest.fn();
    await render(<ExerciseCard exercise={exercise} onAdvance={onAdvance} />);

    await press(label);

    expect(onAdvance).toHaveBeenCalledTimes(1);
  });

  it('UXS-02: a skipped one also goes on', async () => {
    draft({ skipped: 'pain', status: 'saved', pendingElsewhere: true });
    await render(<ExerciseCard exercise={exercise} onAdvance={() => undefined} />);

    expect(screen.getByRole('button', { name: 'Próximo exercício' })).toBeTruthy();
  });

  it('UXS-03: the arrows move, and are off at an end', async () => {
    const onNext = jest.fn();
    await render(<ExerciseCard exercise={exercise} onNext={onNext} />);

    expect(screen.getByRole('button', { name: 'Exercício anterior' }).props.accessibilityState).toMatchObject({ disabled: true });
    await press('Exercício seguinte');
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('UXS-05: "Vazio é peso corporal." shows only with an empty load', async () => {
    const view = await render(<ExerciseCard exercise={exercise} />);
    expect(screen.queryByText('Vazio é peso corporal.')).toBeNull();

    draft({ loads: ['', '', ''] });
    await view.rerender(<ExerciseCard exercise={{ ...exercise }} />);

    expect(screen.getByText('Vazio é peso corporal.')).toBeTruthy();
  });

  it('UXS-06: "Marcar todas as séries" ticks all, concludes and offers the undo with the ticks as they were', async () => {
    draft({ checked: [true, false, false] });
    const onMarkedAll = jest.fn();
    await render(<ExerciseCard exercise={exercise} onMarkedAll={onMarkedAll} />);

    await press('Marcar todas as séries');

    expect(actions.setChecks).toHaveBeenCalledWith([true, true, true]);
    expect(actions.conclude).toHaveBeenCalledWith(false);
    expect(onMarkedAll).toHaveBeenCalledTimes(1);
    expect(await onMarkedAll.mock.calls[0][0]()).toBeNull();
    expect(actions.undoCheckAll).toHaveBeenCalledWith([true, false, false]);
  });

  it('UXS-06: a conclusion that was not saved offers no undo', async () => {
    actions.conclude.mockResolvedValue({ ok: false, reason: 'save' });
    const onMarkedAll = jest.fn();
    await render(<ExerciseCard exercise={exercise} onMarkedAll={onMarkedAll} />);

    await press('Marcar todas as séries');

    expect(onMarkedAll).not.toHaveBeenCalled();
  });

  it.each([
    ['offline', 'Precisa de internet para desmarcar.'],
    ['failed', 'Não foi possível desmarcar. Tente de novo.'],
    ['concluded', 'Este treino já foi concluído.'],
    ['ignored', 'Não foi possível desfazer agora. Tente de novo.'],
  ])('UXS-37: an undo refused as %s says why', async (reason, message) => {
    actions.undoCheckAll.mockResolvedValue({ ok: false, reason });
    const onMarkedAll = jest.fn();
    await render(<ExerciseCard exercise={exercise} onMarkedAll={onMarkedAll} />);
    await press('Marcar todas as séries');

    expect(await onMarkedAll.mock.calls[0][0]()).toBe(message);
  });

  it('UXS-36: with an invalid load there is no "Marcar todas"', async () => {
    draft({ loads: ['abc', '40', '40'] });
    await render(<ExerciseCard exercise={exercise} />);

    expect(screen.getByRole('button', { name: 'Marcar todas as séries' }).props.accessibilityState).toMatchObject({ disabled: true });
  });
});

describe('UXS-07: the rest switch on the workout', () => {
  afterEach(() => useSettings.setState({ values: DEFAULT_SETTINGS, saveError: null }));
  const rest = () => screen.getByRole('switch', { name: 'Contar descanso (60 s)' });

  it('is the preference of the Perfil, and says when the counting starts', async () => {
    await render(<ExerciseCard exercise={exercise} />);
    expect(rest().props.accessibilityState).toMatchObject({ checked: false });

    await act(async () => fireEvent.press(rest()));

    expect(useSettings.getState().values.rest_timer_enabled).toBe(true);
    expect(screen.getByText('Ligado. A contagem começa quando você marcar uma série.')).toBeTruthy();
  });

  it('does not show without a rest in the prescription', async () => {
    await render(<ExerciseCard exercise={{ ...exercise, details: '3x12' }} />);

    expect(screen.queryByRole('switch')).toBeNull();
  });
});

describe('WUI-01 to WUI-04: the muscle tag', () => {
  const tag = (label: string) => screen.getByLabelText(label);
  const style = (label: string) => StyleSheet.flatten(tag(label).props.style);

  it('shows the muscle in a tag outlined in the link color, aligned left, read as the muscle worked', async () => {
    await render(<ExerciseCard exercise={exercise} />);

    expect(style('Músculo trabalhado: Peito')).toMatchObject({ borderColor: palette.light.link, borderWidth: 2, alignSelf: 'flex-start' });
    expect(screen.queryByText('Músculo trabalhado')).toBeNull();
  });

  it.each(['Alongamento', 'Aquecimento'])('%s is a neutral tag read as "Tipo"', async (category) => {
    await render(<ExerciseCard exercise={{ ...exercise, category }} />);

    expect(style(`Tipo: ${category}`).borderColor).toBe(palette.light.borderStrong);
  });

  it('has no tag without a category', async () => {
    await render(<ExerciseCard exercise={{ ...exercise, category: null }} />);

    expect(screen.queryByLabelText(/Músculo trabalhado|^Tipo:/)).toBeNull();
  });
});

describe('WUI-01, WUI-14: the place of the muscle tag', () => {
  it('comes right after the prescription and lets a long category wrap', async () => {
    const category = 'Posterior de coxa, glúteos e lombar';
    await render(<ExerciseCard exercise={{ ...exercise, category }} />);

    const tree = JSON.stringify(screen.toJSON());
    expect(tree.indexOf(exercise.exercise_name)).toBeLessThan(tree.indexOf(`Músculo trabalhado: ${category}`));
    expect(tree.indexOf(exercise.details!)).toBeGreaterThan(0);
    expect(tree.indexOf(exercise.details!)).toBeLessThan(tree.indexOf(`Músculo trabalhado: ${category}`));
    expect(screen.getByText(category).props.numberOfLines).toBeUndefined();
  });
});

describe('WUI-08: an exercise out of view ends its rest without the beep', () => {
  afterEach(() => useSettings.setState({ values: DEFAULT_SETTINGS, saveError: null }));

  it.each([
    [true, 1],
    [false, 0],
  ])('active=%s plays %i beep', async (active, beeps) => {
    jest.mocked(playRestSound).mockClear();
    jest.useFakeTimers();
    useSettings.setState({ values: { ...DEFAULT_SETTINGS, rest_timer_enabled: true }, saveError: null });
    await render(<ExerciseCard exercise={exercise} active={active} />);

    await fireEvent.press(screen.getByRole('button', { name: /^Concluir série 1 de/ }));
    await act(async () => {
      jest.advanceTimersByTime(10 * 60 * 1000);
    });

    expect(playRestSound).toHaveBeenCalledTimes(beeps);
    jest.useRealTimers();
  });
});
