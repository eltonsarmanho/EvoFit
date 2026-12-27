import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { WorkoutDone } from '@/features/training/components/workout-done';

const mockRouter = { push: jest.fn(), dismissTo: jest.fn() };
jest.mock('expo-router', () => ({ router: { push: (to: string) => mockRouter.push(to), dismissTo: (to: string) => mockRouter.dismissTo(to) } }));

beforeEach(() => jest.clearAllMocks());

const press = async (name: string) => act(async () => fireEvent.press(screen.getByRole('button', { name })));
const props = { date: '2026-12-21', done: 3, total: 3, saved: true, onReview: jest.fn() };

describe('UXS-13: the concluded workout', () => {
  it('says what was done and leads to share, to the Início and to the cards', async () => {
    await render(<WorkoutDone {...props} />);
    expect(screen.getByRole('header', { name: 'Treino concluído' })).toBeTruthy();
    expect(screen.getByText('Você fez os 3 exercícios.')).toBeTruthy();
    expect(screen.queryByText('Pendente de envio')).toBeNull();

    await press('Compartilhar treino');
    await press('Voltar ao Início');
    await press('Corrigir cargas');

    expect(mockRouter.push).toHaveBeenCalledWith('/compartilhar/2026-12-21');
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
    expect(props.onReview).toHaveBeenCalledTimes(1);
  });

  it('has nothing to share when nothing was done, and says what waits to be sent', async () => {
    await render(<WorkoutDone {...props} done={0} saved={false} />);

    expect(screen.queryByRole('button', { name: 'Compartilhar treino' })).toBeNull();
    expect(screen.getByText('Você fez 0 de 3 exercícios. 3 ficaram como não feitos.')).toBeTruthy();
    expect(screen.getByText('Pendente de envio')).toBeTruthy();
  });
});
