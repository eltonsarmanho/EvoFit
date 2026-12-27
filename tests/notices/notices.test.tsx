import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { NoticeBell } from '@/features/notices/notice-bell';
import { NoticesScreen } from '@/features/notices/notices-screen';
import { AppApiError } from '@/services/api/errors';
import { getNotices, markNoticeRead, type Notice } from '@/services/endpoints/student';
import { queryClient, resetQueryCache } from '@/services/query/query-client';

const mockPush = jest.fn();
const mockReloadCycles = jest.fn();
let mockFresh = true;
jest.mock('expo-router', () => ({
  router: { push: (href: string) => mockPush(href) },
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/components/navigation/stack-header', () => ({ StackHeader: () => null }));
jest.mock('@/features/training/queries', () => ({
  shouldRetry: () => false,
  useCycleTrainings: () => ({
    data: { data: [{ cycle_id: 3, trainings: [{ template_id: 9 }] }] },
    isFetchedAfterMount: mockFresh,
    refetch: mockReloadCycles,
  }),
}));
jest.mock('@/services/endpoints/student', () => ({ getNotices: jest.fn(), markNoticeRead: jest.fn(() => Promise.resolve()) }));

const read = jest.mocked(getNotices);
const notice = (id: number, extra: Partial<Notice> = {}): Notice => ({
  id,
  kind: 'training',
  ref_id: 9,
  title: `Aviso ${id}`,
  created_at: '2026-12-27T12:00:00Z',
  read: false,
  ...extra,
});
const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
const show = async (ui: React.ReactElement) => {
  await render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
  await flush();
};

beforeEach(() => {
  mockPush.mockClear();
  mockReloadCycles.mockClear();
  mockFresh = true;
  read.mockReset();
  jest.mocked(markNoticeRead).mockClear();
});
afterEach(() => resetQueryCache());

describe('the bell', () => {
  it('HFN-16: says the unread number and opens the list', async () => {
    read.mockResolvedValue({ unread: 2, notices: [] });
    await show(<NoticeBell />);

    expect(screen.getByText('2')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Avisos, 2 não lidos' }));
    expect(mockPush).toHaveBeenCalledWith('/avisos');
  });

  it('HFN-22: stays without a number when the notices cannot be read', async () => {
    read.mockRejectedValue(new AppApiError('network'));
    await show(<NoticeBell />);

    expect(screen.getByRole('button', { name: 'Avisos' })).toBeTruthy();
  });

  it('HFN-22: drops the number when a later read fails', async () => {
    read.mockResolvedValueOnce({ unread: 2, notices: [] }).mockRejectedValue(new AppApiError('network'));
    await show(<NoticeBell />);

    await act(async () => {
      await queryClient.refetchQueries();
    });
    await flush();

    expect(screen.getByRole('button', { name: 'Avisos' })).toBeTruthy();
    expect(screen.queryByText('2')).toBeNull();
  });

  it('HFN-23: is hidden on a server without notices', async () => {
    read.mockRejectedValue(new AppApiError('http', { status: 404 }));
    await show(<NoticeBell />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('HFN-24: reads again when the app comes back', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    read.mockResolvedValue({ unread: 0, notices: [] });
    await show(<NoticeBell />);
    read.mockResolvedValue({ unread: 1, notices: [] });

    await act(async () => {
      for (const [, handler] of listen.mock.calls) handler('active');
    });
    await flush();

    expect(screen.getByRole('button', { name: 'Avisos, 1 não lido' })).toBeTruthy();
  });
});

describe('the list', () => {
  it('HFN-19: keeps the server order and says "Lido" or "Não lido"', async () => {
    read.mockResolvedValue({ unread: 1, notices: [notice(2), notice(1, { read: true })] });
    await show(<NoticesScreen />);

    const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
    expect(names).toEqual(['Não lido. Aviso 2. 27/12', 'Lido. Aviso 1. 27/12']);
    expect(screen.getByText('Não lido · 27/12')).toBeTruthy();
  });

  it.each([
    [{ kind: 'training', ref_id: 9 }, '/treinos/3/9'],
    [{ kind: 'training', ref_id: -3 }, '/treinos'],
    [{ kind: 'anamnesis', ref_id: 0 }, '/questionario'],
  ])('HFN-20: a tap on %j marks it read and opens %s', async (extra, href) => {
    read.mockResolvedValue({ unread: 1, notices: [notice(4, extra)] });
    await show(<NoticesScreen />);

    await fireEvent.press(screen.getByRole('button'));

    await flush();
    expect(markNoticeRead).toHaveBeenCalledWith(4);
    expect(mockPush).toHaveBeenCalledWith(href);
    expect(screen.getByRole('button').props.accessibilityLabel).toMatch(/^Lido\./);
  });

  it.each([
    ['a removed training', { ref_id: 55 }],
    ['a removed cycle', { ref_id: -8 }],
  ])('HFN-28: a tap on %s only marks it read', async (_, extra) => {
    read.mockResolvedValue({ unread: 1, notices: [notice(4, extra)] });
    await show(<NoticesScreen />);

    await fireEvent.press(screen.getByRole('button'));
    await flush();

    expect(markNoticeRead).toHaveBeenCalledWith(4);
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByLabelText('Lido. Aviso 4. 27/12')).toBeTruthy();
  });

  it('HFN-28: opens nothing from a training list older than the screen', async () => {
    mockFresh = false;
    read.mockResolvedValue({ unread: 1, notices: [notice(4)] });
    await show(<NoticesScreen />);

    await fireEvent.press(screen.getByRole('button'));

    expect(mockPush).not.toHaveBeenCalled();
    expect(mockReloadCycles).toHaveBeenCalled();
  });

  it('HFN-21: says there is no notice', async () => {
    read.mockResolvedValue({ unread: 0, notices: [] });
    await show(<NoticesScreen />);

    expect(screen.getByText('Nenhum aviso')).toBeTruthy();
  });

  it('HFN-22: shows the error with "Tentar de novo"', async () => {
    read.mockRejectedValueOnce(new AppApiError('network')).mockResolvedValue({ unread: 0, notices: [] });
    await show(<NoticesScreen />);

    expect(screen.getByText('Não foi possível ler os avisos.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    await flush();
    expect(screen.getByText('Nenhum aviso')).toBeTruthy();
  });

  it('HFN-25: nothing of the previous student stays after the session cache is emptied', async () => {
    read.mockResolvedValue({ unread: 1, notices: [notice(1)] });
    await show(<NoticeBell />);

    resetQueryCache();

    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});
