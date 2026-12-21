import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, StyleSheet } from 'react-native';

import { WorkoutSummary, type SummaryExercise } from '@/features/training/components/workout-summary';
import { minTouch } from '@/theme/tokens';

const item = (id: number, name: string, done: boolean, ticked = 0): SummaryExercise => ({ id, name, done, ticked, sets: 4 });
const some = [item(1, 'Supino', true, 4), item(2, 'Remada', false, 3), item(3, 'Rosca', false)];
const all = some.map((exercise) => ({ ...exercise, done: true }));

const actions = { onReason: jest.fn(), onOpen: jest.fn(), onBack: jest.fn(), onFinish: jest.fn() };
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
const button = (name: string) => screen.getByRole('button', { name });
const dialog = () => alert.mock.calls[0] as [string, string, { text: string; onPress?: () => void }[], { cancelable: boolean }];

describe('PART-02, PART-03, PART-12: what the summary says', () => {
  it('counts and lists what was done and what is pending, with the ticks of each pending one', async () => {
    await summary();

    expect(screen.getByLabelText('Feitos: 1')).toBeTruthy();
    expect(screen.getByLabelText('Pendentes: 2')).toBeTruthy();
    expect(screen.getByLabelText('Supino, feito')).toBeTruthy();
    expect(screen.getByText('3 de 4 séries marcadas')).toBeTruthy();
    expect(screen.getByText('0 de 4 séries marcadas')).toBeTruthy();
  });

  it('"Abrir" asks for that exercise', async () => {
    await summary();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Abrir' })[1]);

    expect(actions.onOpen).toHaveBeenCalledWith(3);
  });

  it.each([
    [some, 'Você chegou ao fim do treino. Fez 1 de 3 exercícios.'],
    [all, 'Treino completo! Você fez os 3 exercícios.'],
    [[all[0]], 'Treino completo! Você fez o único exercício.'],
    [[some[1]], 'Você chegou ao fim do treino. Fez 0 de 1 exercício.'],
  ])('gives the end-of-workout feedback', async (exercises, text) => {
    await summary({ exercises });

    expect(screen.getByText(text)).toBeTruthy();
  });

  it('lets the student go back to the exercises', async () => {
    await summary();

    await fireEvent.press(button('Voltar aos exercícios'));

    expect(actions.onBack).toHaveBeenCalled();
  });
});

describe('PART-04, PART-05, PART-07: ending with pending exercises', () => {
  it('highlights the button and says how many are missing', async () => {
    await summary();

    expect(screen.getByText('Faltam 2 exercícios. Você ainda pode voltar e fazer.')).toBeTruthy();
    expect(button('Encerrar treino com pendências').props.accessibilityState).toMatchObject({ disabled: false });
  });

  it('confirms naming what is missing, and only "Encerrar treino" finishes', async () => {
    await summary();

    await fireEvent.press(button('Encerrar treino com pendências'));

    const [title, text, buttons, options] = dialog();
    expect(title).toBe('Encerrar com 2 exercícios pendentes?');
    expect(text).toBe('Remada, Rosca. O treino conta como concluído e não dá para desmarcar.');
    expect(buttons.map((entry) => entry.text)).toEqual(['Voltar', 'Encerrar treino']);
    expect(options).toEqual({ cancelable: true });
    expect(buttons[0].onPress).toBeUndefined();
    expect(actions.onFinish).not.toHaveBeenCalled();
    await act(async () => buttons[1].onPress?.());
    expect(actions.onFinish).toHaveBeenCalledTimes(1);
  });

  it('words one pending exercise in the singular', async () => {
    await summary({ exercises: [some[0], some[1]] });

    expect(screen.getByText('Falta 1 exercício. Você ainda pode voltar e fazer.')).toBeTruthy();
    await fireEvent.press(button('Encerrar treino com pendências'));
    expect(dialog()[0]).toBe('Encerrar com 1 exercício pendente?');
  });

  it('allows ending with everything skipped, saying 0 of N', async () => {
    await summary({ exercises: [some[1], some[2]] });

    expect(screen.getByText('Você chegou ao fim do treino. Fez 0 de 2 exercícios.')).toBeTruthy();
    expect(button('Encerrar treino com pendências').props.accessibilityState).toMatchObject({ disabled: false });
  });

  it('is off while a record needs attention', async () => {
    await summary({ blocked: true });

    expect(screen.getByText('Resolva antes o exercício que não pôde ser salvo.')).toBeTruthy();
    expect(button('Encerrar treino com pendências').props.accessibilityState).toMatchObject({ disabled: true });
  });
});

describe('PART-08: nothing pending', () => {
  it.each([
    [all, 'Você marcou os 3 exercícios.'],
    [[all[0]], 'Você marcou o único exercício.'],
  ])('offers "Concluir treino" with the confirmation of before', async (exercises, start) => {
    await summary({ exercises, canSkip: false });

    await fireEvent.press(button('Concluir treino'));

    const [title, text, buttons] = dialog();
    expect(title).toBe('Concluir o treino?');
    expect(text).toBe(`${start} Depois de confirmar, não dá para desmarcar. As cargas ainda podem ser corrigidas.`);
    expect(buttons.map((entry) => entry.text)).toEqual(['Voltar', 'Concluir treino']);
  });
});

describe('SKIP-01, SKIP-02, SKIP-05: the reason', () => {
  const chips = (name: string) => screen.getAllByRole('checkbox', { name })[0];

  it('offers the four reasons for each pending exercise, tall enough to touch', async () => {
    await summary();

    for (const name of ['Sem tempo', 'Aparelho ocupado', 'Dor', 'Outro']) {
      expect(screen.getAllByRole('checkbox', { name })).toHaveLength(2);
      expect(StyleSheet.flatten(chips(name).props.style)).toMatchObject({ minHeight: minTouch });
    }
  });

  it('marks the chosen one with "✓" and the checked state, one at most', async () => {
    await summary({ reasons: { 2: 'pain' } });

    expect(screen.getByText('✓ Dor')).toBeTruthy();
    expect(chips('Dor').props.accessibilityState).toMatchObject({ checked: true });
    expect(chips('Sem tempo').props.accessibilityState).toMatchObject({ checked: false });

    await fireEvent.press(chips('Sem tempo'));
    expect(actions.onReason).toHaveBeenLastCalledWith(2, 'no_time');
    await fireEvent.press(chips('Dor'));
    expect(actions.onReason).toHaveBeenLastCalledWith(2, null);
  });

  it('asks for none to end the workout', async () => {
    await summary();

    await fireEvent.press(button('Encerrar treino com pendências'));
    await act(async () => dialog()[2][1].onPress?.());

    expect(actions.onFinish).toHaveBeenCalled();
    expect(actions.onReason).not.toHaveBeenCalled();
  });
});

describe('a concluded workout being reviewed', () => {
  it('shows what was not done and offers nothing to change', async () => {
    await summary({ concluded: true });

    expect(screen.getByLabelText('Não feitos: 2')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});
