import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { router } from 'expo-router';

import { RecentList } from '@/features/home/components/recent-list';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const push = jest.mocked(router.push);
const recent = [
  { date: '2026-12-09', name: 'Treino B' },
  { date: '2026-12-04', name: 'Treino A' },
  { date: '2026-12-02', name: 'Treino' },
];

beforeEach(() => push.mockClear());

describe('HOME-12, HOME-13: recent workouts', () => {
  it('lists the items in the given order, each with weekday and date and its name', async () => {
    await render(<RecentList recent={recent} />);

    expect(screen.getByRole('header', { name: 'Últimos treinos' })).toBeTruthy();
    expect(screen.getAllByRole('button').map((node) => node.props.accessibilityLabel)).toEqual([
      'quarta-feira, 9 de dezembro, Treino B',
      'sexta-feira, 4 de dezembro, Treino A',
      'quarta-feira, 2 de dezembro, Treino',
    ]);
    expect(screen.getByText('sexta-feira, 4 de dezembro')).toBeTruthy();
    expect(screen.getByText('Treino A')).toBeTruthy();
  });

  it('tapping an item opens diario/<date> of that item', async () => {
    await render(<RecentList recent={recent} />);

    await fireEvent.press(screen.getByRole('button', { name: 'sexta-feira, 4 de dezembro, Treino A' }));

    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/diario/2026-12-04');
  });

  it('each item is at least 44 pt tall', async () => {
    await render(<RecentList recent={recent} />);

    for (const item of screen.getAllByRole('button')) {
      expect(StyleSheet.flatten(item.props.style).minHeight).toBeGreaterThanOrEqual(44);
    }
  });

  it('with none concluded shows "Nenhum treino concluído ainda." and no item', async () => {
    await render(<RecentList recent={[]} />);

    expect(screen.getByText('Nenhum treino concluído ainda.')).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('with an unknown conclusion (null) renders nothing', async () => {
    await render(<RecentList recent={null} />);

    expect(screen.queryByText('Últimos treinos')).toBeNull();
    expect(screen.queryByText('Nenhum treino concluído ainda.')).toBeNull();
  });
});
