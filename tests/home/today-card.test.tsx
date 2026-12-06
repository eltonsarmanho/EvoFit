import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { TodayCard } from '@/features/home/components/today-card';
import type { ReadStatus, TodayState } from '@/features/home/domain/today';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const TODAY = '2026-12-09';
const NEXT = { date: '2026-12-11', name: 'Treino A' };
const push = jest.mocked(router.push);

function show(card: TodayState, status: ReadStatus = 'ready', next: typeof NEXT | null = null, onRetry = jest.fn()) {
  return render(<TodayCard status={status} card={card} today={TODAY} next={next} onRetry={onRetry} />);
}

beforeEach(() => push.mockClear());

describe('HOME-02: scheduled', () => {
  it('shows "Treino de hoje", the name and "Começar treino", which opens training/<today>', async () => {
    await show({ kind: 'scheduled', name: 'Treino B', resume: false });

    expect(screen.getByRole('header', { name: 'Treino de hoje' })).toBeTruthy();
    expect(screen.getByText('Treino B')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continuar treino' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Começar treino' }));

    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/training/2026-12-09');
  });

  it('with an exercise already concluded on the device the button reads "Continuar treino" and opens the same route', async () => {
    await show({ kind: 'scheduled', name: 'Treino B', resume: true });

    expect(screen.queryByRole('button', { name: 'Começar treino' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar treino' }));

    expect(push).toHaveBeenCalledWith('/training/2026-12-09');
  });
});

describe('HOME-03: concluded', () => {
  it('shows "Treino de hoje concluído", the name and "Ver no Diário", which opens diario/<today>, with no execute button', async () => {
    await show({ kind: 'concluded', name: 'Treino B' });

    expect(screen.getByRole('header', { name: 'Treino de hoje concluído' })).toBeTruthy();
    expect(screen.getByText('Treino B')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Começar treino' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Continuar treino' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver no Diário' }));

    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/diario/2026-12-09');
  });
});

describe('HOME-04: rest', () => {
  it('with a next workout shows rest, "Próximo treino: <weekday, d de mês> · <name>" and "Ver treinos", which opens the Treinos tab', async () => {
    await show({ kind: 'rest' }, 'ready', NEXT);

    expect(screen.getByRole('header', { name: 'Hoje é dia de descanso.' })).toBeTruthy();
    expect(screen.getByText('Próximo treino: sexta-feira, 11 de dezembro · Treino A')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver treinos' }));

    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/treinos');
  });

  it('without a next workout shows only the rest text and "Ver treinos"', async () => {
    await show({ kind: 'rest' }, 'ready', null);

    expect(screen.getByText('Hoje é dia de descanso.')).toBeTruthy();
    expect(screen.queryByText(/Próximo treino/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Ver treinos' })).toBeTruthy();
  });
});

describe('HOME-05: loading and error never claim rest or conclusion', () => {
  it('loading shows an indicator and no day claim, no action', async () => {
    await show({ kind: 'unknown' }, 'loading', NEXT);

    expect(screen.getByLabelText('Carregando treino de hoje')).toBeTruthy();
    expect(screen.queryByText(/descanso|concluído|Próximo treino/)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('error shows the message and "Tentar de novo", which retries, and no day claim', async () => {
    const onRetry = jest.fn();
    await show({ kind: 'unknown' }, 'error', NEXT, onRetry);

    expect(screen.getByText('Não foi possível carregar o treino de hoje.')).toBeTruthy();
    expect(screen.queryByText(/descanso|concluído|Próximo treino/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ver treinos' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });
});

describe('HOME-06: scheduled without a conclusion claim', () => {
  it('a scheduled card (conclusion unknown) offers the execution and never says concluded', async () => {
    await show({ kind: 'scheduled', name: 'Treino B', resume: false });

    expect(screen.queryByText(/concluído/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Começar treino' })).toBeTruthy();
  });
});
