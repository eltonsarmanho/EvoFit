import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, StyleSheet } from 'react-native';

import { WorkoutSummary, type SummaryExercise } from '@/features/training/components/workout-summary';
import { minTouch } from '@/theme/tokens';

const item = (id: number, name: string, done: boolean, ticked = 0): SummaryExercise => ({ id, name, done, ticked, sets: 4, load: '40 kg' });
const some = [item(1, 'Supino', true, 4), item(2, 'Remada', false, 3), item(3, 'Rosca', false)];
const all = some.map((exercise) => ({ ...exercise, done: true }));

const actions = { onReason: jest.fn(), onOpen: jest.fn(), onFinish: jest.fn() };
let alert: jest.SpyInstance;
beforeEach(() => {
  Object.values(actions).forEach((fn) => fn.mockReset());
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(() => alert.mockRestore());

function summary(props: Partial<React.ComponentProps<typeof WorkoutSummary>> = {}) {
  return render(
    <WorkoutSummary exercises={some} concluded={false} canSkip blocked={false} message={null} reasons={{}} {...actions} {...props} />,
  );
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const dialog = () => alert.mock.calls[0] as [string, string, { text: string; onPress?: () => void }[], { cancelable: boolean }];
const END = 'Encerrar com 2 pendentes';

describe('UXS-10: what the summary says', () => {
  it.each([
    [some, 'Você fez 1 de 3 exercícios'],
    [all, 'Você fez os 3 exercícios'],
    [[all[0]], 'Você fez o único exercício'],
    [[some[1]], 'Você fez 0 de 1 exercício'],
  ])('is titled by what was done', async (exercises, text) => {
    await summary({ exercises });

    expect(screen.getByRole('header', { name: text })).toBeTruthy();
  });

  it('lists each exercise with its load or its ticked sets, and a tap asks for it', async () => {
    await summary();

    expect(button('Supino, feito, 40 kg')).toBeTruthy();
    expect(screen.getByText('3 de 4 séries · conta como não feito')).toBeTruthy();
    expect(screen.getByText('0 de 4 séries · conta como não feito')).toBeTruthy();
    expect(screen.getByText('Ainda dá para voltar: toque num exercício.')).toBeTruthy();

    await fireEvent.press(button(/^Rosca, não feito/));
    expect(actions.onOpen).toHaveBeenLastCalledWith(3);
    await fireEvent.press(button(/^Supino/));
    expect(actions.onOpen).toHaveBeenLastCalledWith(1);
  });
});

describe('UXS-12: ending with pending exercises', () => {
  it('confirms naming what is missing and what is lost, and only "Encerrar treino" finishes', async () => {
    await summary();

    await fireEvent.press(button(END));

    const [title, text, buttons, options] = dialog();
    expect(title).toBe('Encerrar com 2 exercícios pendentes?');
    expect(text).toBe('Remada, Rosca. O treino conta como concluído e não dá para desmarcar. As séries já marcadas neles não são guardadas.');
    expect(buttons.map((entry) => entry.text)).toEqual(['Voltar', 'Encerrar treino']);
    expect(options).toEqual({ cancelable: true });
    expect(actions.onFinish).not.toHaveBeenCalled();
    await act(async () => buttons[1].onPress?.());
    expect(actions.onFinish).toHaveBeenCalledTimes(1);
  });

  it('words one pending exercise in the singular and says nothing about sets when none is ticked', async () => {
    await summary({ exercises: [some[0], some[2]] });

    await fireEvent.press(button('Encerrar com 1 pendente'));

    expect(dialog()[0]).toBe('Encerrar com 1 exercício pendente?');
    expect(dialog()[1]).toBe('Rosca. O treino conta como concluído e não dá para desmarcar.');
    expect(screen.getByText('Por que não fez o que faltou? (opcional)')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Motivos diferentes por exercício' })).toBeNull();
  });

  it('is off while a record needs attention', async () => {
    await summary({ blocked: true });

    expect(screen.getByText('Resolva antes o exercício que não pôde ser salvo.')).toBeTruthy();
    expect(button(END).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('SHOW-06: an older server cannot end with pending ones and asks no reason', async () => {
    await summary({ canSkip: false });

    expect(screen.getByText('Disponível depois da atualização do servidor.')).toBeTruthy();
    expect(button(END).props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});

describe('UXS-11: nothing pending', () => {
  it('warns before and concludes by one tap, with no dialog', async () => {
    await summary({ exercises: all, canSkip: false });

    expect(screen.getByText('Depois de concluir não dá para desmarcar. As cargas ainda podem ser corrigidas.')).toBeTruthy();
    await fireEvent.press(button('Concluir treino'));

    expect(actions.onFinish).toHaveBeenCalledTimes(1);
    expect(alert).not.toHaveBeenCalled();
  });
});

describe('UXS-12 / SKIP-01: the reason', () => {
  const chips = (name: string) => screen.getAllByRole('checkbox', { name });

  it('is one for all the pending ones, tall enough to touch', async () => {
    await summary();

    for (const name of ['Sem tempo', 'Aparelho ocupado', 'Dor', 'Outro']) {
      expect(chips(name)).toHaveLength(1);
      expect(StyleSheet.flatten(chips(name)[0].props.style)).toMatchObject({ minHeight: minTouch });
    }
    await fireEvent.press(chips('Dor')[0]);
    expect(actions.onReason.mock.calls).toEqual([
      [2, 'pain'],
      [3, 'pain'],
    ]);
  });

  it('marks the chosen one with "✓" and the same one removes it', async () => {
    await summary({ reasons: { 2: 'pain', 3: 'pain' } });

    expect(screen.getByText('✓ Dor')).toBeTruthy();
    await fireEvent.press(chips('Dor')[0]);
    expect(actions.onReason.mock.calls).toEqual([
      [2, null],
      [3, null],
    ]);
  });

  it('can be told per exercise, and going back to one uses the first', async () => {
    await summary({ reasons: { 2: 'pain', 3: 'pain' } });

    await fireEvent.press(button('Motivos diferentes por exercício'));
    expect(chips('Dor')).toHaveLength(2);
    await fireEvent.press(chips('Sem tempo')[1]);
    expect(actions.onReason).toHaveBeenLastCalledWith(3, 'no_time');

    actions.onReason.mockClear();
    await fireEvent.press(button('Usar um motivo para todos'));
    expect(actions.onReason.mock.calls).toEqual([
      [2, 'pain'],
      [3, 'pain'],
    ]);
  });

  it('asks for none to end the workout', async () => {
    await summary();

    await fireEvent.press(button(END));
    await act(async () => dialog()[2][1].onPress?.());

    expect(actions.onFinish).toHaveBeenCalled();
    expect(actions.onReason).not.toHaveBeenCalled();
  });
});

describe('a concluded workout being reviewed', () => {
  it('says why each one was not done and offers only to open them', async () => {
    await summary({ concluded: true, exercises: [some[0], { ...some[1], skipped: 'pain' }] });

    expect(button('Remada, não feito, Não feito · Dor')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /Encerrar|Concluir/ })).toBeNull();
  });
});
