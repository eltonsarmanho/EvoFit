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

describe('UXS-29: the last workout in one line', () => {
  it('says only the latest, with its day, and opens it in the Diário', async () => {
    await render(<RecentList recent={recent} />);

    expect(screen.queryByText(/Treino A/)).toBeNull();
    const line = screen.getByRole('button', { name: 'Último treino: Treino B, 09/12' });
    expect(StyleSheet.flatten(line.props.style).minHeight).toBeGreaterThanOrEqual(44);
    await fireEvent.press(line);
    expect(push).toHaveBeenCalledWith('/diario/2026-12-09');
  });

  it.each([
    ['today is already concluded', recent, true],
    ['none was concluded', [], false],
    ['the conclusion is unknown (HOME-13)', null, false],
  ])('shows nothing when %s', async (_name, list, hidden) => {
    await render(<RecentList recent={list} hidden={hidden} />);

    expect(screen.queryByText(/Último treino/)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
