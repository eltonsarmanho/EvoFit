import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';

import { DayDetail } from '@/features/diary/components/day-detail';
import type { DayDetail as DayDetailState, DayRow } from '@/features/diary/use-day-detail';

const NOW = new Date(2026, 11, 4, 12, 0, 0);
beforeEach(() => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout'] });
});
afterEach(() => jest.useRealTimers());

const exercise = (id: number, name: string, order: number): DayRow['exercise'] => ({
  id,
  exercise_name: name,
  category: null,
  details: null,
  weight: '99kg',
  last_session_weight: null,
  last_session_date: null,
  planned_sets: null,
  planned_reps: null,
  urls: null,
  order,
});

type Ready = Extract<DayDetailState, { status: 'ready' }>;
const ready = (extra: Partial<Ready> = {}): Ready => ({
  status: 'ready',
  scheduleId: 9,
  trainingType: 'Treino A',
  rows: [
    { exercise: exercise(1, 'Supino', 1), load: { kind: 'registered', text: '40-45kg', sets: 3 } },
    { exercise: exercise(2, 'Remada', 2), load: { kind: 'none' } },
  ],
  loadsFailed: false,
  source: 'network',
  fetchedAt: NOW.getTime(),
  heartRate: null,
  refetch: jest.fn(),
  ...extra,
});

const show = (detail: Parameters<typeof DayDetail>[0]['detail'], date = '2026-12-02', onOpenTraining = jest.fn()) =>
  render(<DayDetail date={date} detail={detail} onOpenTraining={onOpenTraining} />);

describe('DIARY-15..18: workout and loads', () => {
  it('shows the long date, the training type and the exercises in the given order with their loads', async () => {
    await show(ready());

    expect(screen.getByText('quarta-feira, 2 de dezembro de 2026')).toBeTruthy();
    expect(screen.getByText('Treino A')).toBeTruthy();
    expect(screen.getByText('Carga registrada: 40-45kg')).toBeTruthy();
    expect(screen.getByText('Sem carga registrada')).toBeTruthy();
    expect(screen.getAllByText(/^(Supino|Remada)$/).map((node) => node.props.children)).toEqual(['Supino', 'Remada']);
  });

  it('never shows the suggested weight', async () => {
    await show(ready());

    expect(screen.queryByText('99kg', { exact: false })).toBeNull();
  });
});

describe('DIARY-23: "Abrir treino"', () => {
  it('navigates with the date, also for a past date', async () => {
    const onOpen = jest.fn();
    await show(ready(), '2026-01-05', onOpen);
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir treino' }));

    expect(onOpen).toHaveBeenCalledWith('2026-01-05');
  });
});

describe('DIARY-20, DIARY-21: no workout', () => {
  it('shows the message, no button, and keeps the heart-rate block', async () => {
    await show({
      status: 'none',
      heartRate: { date: '2026-12-02', has_heart_rate_data: true, avg_hr: 132, max_hr: 171, intensity_zone: 'Zona 3' },
      refetch: jest.fn(),
    });

    expect(screen.getByText('Nenhum treino agendado para este dia.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir treino' })).toBeNull();
    expect(screen.getByText('FC média 132 bpm · máxima 171 bpm')).toBeTruthy();
  });

  it('shows the heart-rate block of the workout day too', async () => {
    await show(ready({ heartRate: { date: '2026-12-02', has_heart_rate_data: true, avg_hr: 140, max_hr: 160, intensity_zone: 'Zona 2' } }));

    expect(screen.getByText('FC média 140 bpm · máxima 160 bpm')).toBeTruthy();
  });
});

describe('DIARY-24: loads failed', () => {
  it('lists the exercises, warns, offers retry and never claims "Sem carga registrada"', async () => {
    const refetch = jest.fn();
    await show(
      ready({
        loadsFailed: true,
        refetch,
        rows: [
          { exercise: exercise(1, 'Supino', 1), load: { kind: 'unknown' } },
          { exercise: exercise(2, 'Remada', 2), load: { kind: 'unknown' } },
        ],
      }),
    );

    expect(screen.getByText('Supino')).toBeTruthy();
    expect(screen.getByText('Remada')).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar as cargas registradas.')).toBeTruthy();
    expect(screen.queryByText('Sem carga registrada')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe('DIARY-25: day failure', () => {
  it('shows the error and "Tentar de novo"', async () => {
    const refetch = jest.fn();
    await show({ status: 'error', heartRate: null, refetch });

    expect(screen.getByText('Não foi possível carregar o dia. Tente de novo.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir treino' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe('DIARY-36: stored copy', () => {
  it('shows "Atualizado há" with a single retry button', async () => {
    await show(ready({ source: 'cache', fetchedAt: NOW.getTime() - 3 * 60_000 }));

    expect(screen.getByText('Atualizado há 3 min')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Tentar de novo' })).toHaveLength(1);
  });

  it('shows no stale label for network data', async () => {
    await show(ready());

    expect(screen.queryByText('Atualizado há', { exact: false })).toBeNull();
  });
});

describe('theme', () => {
  it('colors come only from the theme', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/diary/components/day-detail.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});
