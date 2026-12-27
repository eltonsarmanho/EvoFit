import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { ProgressionList } from '@/features/diary/components/progression-list';
import type { Progression } from '@/features/diary/use-progression';
import type { CycleTrainings } from '@/services/endpoints/diary';

let mockLocal: ReadonlyMap<string, number> = new Map();
let mockProgression: Progression;
const mockUseProgression = jest.fn((dates: readonly string[]) => {
  void dates;
  return mockProgression;
});

jest.mock('@/features/training/use-local-concluded-dates', () => ({
  useLocalConcludedCounts: () => mockLocal,
  useLocalConcludedDates: () => new Set(mockLocal.keys()),
}));
jest.mock('@/features/diary/use-progression', () => ({ useProgression: (dates: readonly string[]) => mockUseProgression(dates) }));

const progressionOf = (overrides: Partial<Progression> = {}): Progression => ({
  done: 0,
  total: 0,
  loading: false,
  exercises: [],
  failed: [],
  source: 'network',
  fetchedAt: 0,
  retryFailed: jest.fn(),
  ...overrides,
});

const cycles: CycleTrainings = [
  {
    cycle_id: 3,
    cycle_name: 'Ciclo Força',
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    trainings: [
      {
        template_id: 5,
        name: 'Treino A',
        level: 2,
        frequency: null,
        exercise_count: 8,
        scheduled_count: 3,
        scheduled_dates: [
          { date: '2026-12-02', has_executions: true, completed: true },
          { date: '2026-12-09', has_executions: true, completed: true },
          { date: '2026-12-16', has_executions: false, completed: false },
        ],
      },
      {
        template_id: 6,
        name: 'Treino B',
        level: 1,
        frequency: null,
        exercise_count: 6,
        scheduled_count: 2,
        scheduled_dates: [
          { date: '2026-12-03', has_executions: false, completed: false },
          { date: '2026-12-10', has_executions: false, completed: false },
        ],
      },
    ],
  },
];

beforeEach(() => {
  mockLocal = new Map();
  mockProgression = progressionOf();
  mockUseProgression.mockClear();
});

const COUNT = (done: number, total: number) =>
  `Do começo do ciclo até agora · ${done} de ${total} treinos feitos · 01/12 a 31/12`;
const field = () => screen.getByTestId('training-field');
const openChoices = () => fireEvent.press(screen.getByRole('button', { name: /^Treino: .*Trocar$/ }));
const choice = (name: string) => screen.getByRole('radio', { name });
const choose = async (name: string) => {
  await openChoices();
  await fireEvent.press(choice(name));
};

describe('CRG-01..05: one field for the training', () => {
  it('shows only the chosen training and the period, without the other names', async () => {
    await render(<ProgressionList cycles={cycles} />);

    expect(within(field()).getByText('Treino A')).toBeTruthy();
    expect(screen.queryByText('Treino B')).toBeNull();
    expect(screen.queryByText('Ciclo Força')).toBeNull();
    expect(screen.getByText(COUNT(2, 3))).toBeTruthy();
    expect(screen.queryByText('Escolha o treino')).toBeNull();
  });

  it('opens "Escolha o treino" with every training and the current one checked', async () => {
    await render(<ProgressionList cycles={cycles} />);

    await openChoices();

    expect(screen.getByText('Escolha o treino')).toBeTruthy();
    expect(choice('Treino A').props.accessibilityState).toMatchObject({ checked: true });
    expect(choice('Treino B').props.accessibilityState).toMatchObject({ checked: false });
  });

  it('closes the panel on a choice and reads only that training', async () => {
    const both: CycleTrainings = [
      {
        ...cycles[0],
        trainings: [
          cycles[0].trainings[0],
          { ...cycles[0].trainings[1], scheduled_dates: [{ date: '2026-12-03', has_executions: true, completed: true }] },
        ],
      },
    ];
    await render(<ProgressionList cycles={both} />);
    mockUseProgression.mockClear();

    await choose('Treino B');

    expect(screen.queryByText('Escolha o treino')).toBeNull();
    expect(within(field()).getByText('Treino B')).toBeTruthy();
    expect(mockUseProgression).toHaveBeenLastCalledWith(['2026-12-03']);
    expect(mockUseProgression.mock.calls.every(([dates]) => dates.join() === '2026-12-03')).toBe(true);
  });

  it('a single training has no panel and no arrow', async () => {
    await render(<ProgressionList cycles={[{ ...cycles[0], trainings: [cycles[0].trainings[0]] }]} />);

    expect(within(field()).getByText('Treino A')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Trocar$/ })).toBeNull();
    expect(screen.queryByTestId('training-field-arrow')).toBeNull();
    await fireEvent.press(field());
    expect(screen.queryByText('Escolha o treino')).toBeNull();
    expect(field().props.accessibilityState?.disabled).toBeFalsy();
  });

  it('with two active cycles names the cycle under each training', async () => {
    const second = { ...cycles[0], cycle_id: 4, cycle_name: 'Ciclo Base', trainings: [cycles[0].trainings[1]] };
    await render(<ProgressionList cycles={[cycles[0], second]} />);

    expect(within(field()).getByText('Ciclo Força')).toBeTruthy();
    await openChoices();
    expect(within(screen.getByRole('radio', { name: 'Treino B, Ciclo Base' })).getByText('Ciclo Base')).toBeTruthy();
  });
});

it('CRG-01: it opens on the first training with a registered load', async () => {
  const [first, second] = cycles[0].trainings;
  const onlySecond: CycleTrainings = [
    {
      ...cycles[0],
      trainings: [second, first],
    },
  ];
  await render(<ProgressionList cycles={onlySecond} />);

  expect(within(field()).getByText('Treino A')).toBeTruthy();
});

describe('CRG-21: the concluded count', () => {
  it('counts a date concluded only on this device', async () => {
    mockLocal = new Map([['2026-12-16', 8]]);
    await render(<ProgressionList cycles={cycles} />);

    expect(screen.getByText(COUNT(3, 3))).toBeTruthy();
  });
});

describe('DIARY-40: an unfinished session', () => {
  it('does not count as concluded, but its loads are shown', async () => {
    const started: CycleTrainings = [
      {
        ...cycles[0],
        trainings: [
          { ...cycles[0].trainings[0], scheduled_dates: [{ date: '2026-12-02', has_executions: true, completed: false }] },
        ],
      },
    ];
    await render(<ProgressionList cycles={started} />);

    expect(screen.getByText(COUNT(0, 3))).toBeTruthy();
    expect(mockUseProgression).toHaveBeenLastCalledWith(['2026-12-02']);
  });
});

describe('DIARY-29, DIARY-30: empty states', () => {
  it('without scheduled_dates shows the server-update message and no list', async () => {
    const old: CycleTrainings = [{ ...cycles[0], trainings: [{ ...cycles[0].trainings[0], scheduled_dates: undefined }] }];
    await render(<ProgressionList cycles={old} />);

    expect(screen.getByText('Disponível depois da atualização do servidor.')).toBeTruthy();
    expect(screen.queryByText('Ciclo Força')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('without any cycle shows "Nenhum ciclo ativo."', async () => {
    await render(<ProgressionList cycles={[]} />);

    expect(screen.getByText('Nenhum ciclo ativo.')).toBeTruthy();
  });

  it('a training without a concluded date shows "Nenhuma carga registrada neste ciclo ainda." and loads nothing', async () => {
    await render(<ProgressionList cycles={cycles} />);
    mockUseProgression.mockClear();

    await choose('Treino B');

    expect(screen.getByText(COUNT(0, 2))).toBeTruthy();
    expect(screen.getByText('Nenhuma carga registrada neste ciclo ainda.')).toBeTruthy();
    expect(mockUseProgression).not.toHaveBeenCalled();
  });
});

describe('DIARY-31, DIARY-34: the chosen training', () => {
  it('reads only its concluded dates, without a tap', async () => {
    await render(<ProgressionList cycles={cycles} />);

    expect(mockUseProgression).toHaveBeenCalledWith(['2026-12-02', '2026-12-09']);
  });

  it('shows the loads of the loaded sessions', async () => {
    mockProgression = progressionOf({
      total: 2,
      done: 2,
      exercises: [{ id: 1, name: 'Supino', entries: [{ date: '2026-12-02', weight: '40kg' }, { date: '2026-12-09', weight: '42,5kg' }] }],
    });
    await render(<ProgressionList cycles={cycles} />);

    expect(screen.getByText('Supino')).toBeTruthy();
    expect(screen.getByText('40 → 42,5 kg')).toBeTruthy();
    expect(screen.getByText('▲ +6%')).toBeTruthy();
  });

  it('shows the indicator and "Carregando sessão X de Y" while loading', async () => {
    mockProgression = progressionOf({ loading: true, done: 1, total: 2 });
    await render(<ProgressionList cycles={cycles} />);

    expect(screen.getByText('Carregando sessão 2 de 2')).toBeTruthy();
    expect(screen.getByTestId('progression-loading')).toBeTruthy();
  });

  it('shows no indicator once the sessions have loaded', async () => {
    mockProgression = progressionOf({ loading: false, done: 2, total: 2 });
    await render(<ProgressionList cycles={cycles} />);

    expect(screen.queryByTestId('progression-loading')).toBeNull();
    expect(screen.queryByText('Carregando sessão', { exact: false })).toBeNull();
  });
});

describe('DIARY-33, DIARY-34: copy and failure while still loading', () => {
  it('shows no "Atualizado há" until the progression has loaded, and one "Tentar de novo" for the failed sessions', async () => {
    const retryFailed = jest.fn();
    mockProgression = progressionOf({ loading: true, source: 'cache', done: 1, total: 2, failed: ['2026-12-02'], retryFailed });
    await render(<ProgressionList cycles={cycles} />);

    expect(screen.queryByText(/Atualizado há/)).toBeNull();
    expect(screen.getByTestId('progression-loading')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Tentar de novo' })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(retryFailed).toHaveBeenCalledTimes(1);
  });
});

describe('DIARY-33: partial failure', () => {
  it('keeps the loaded sessions, shows "Não foi possível carregar N sessões." and retries only the failed ones', async () => {
    const retryFailed = jest.fn();
    mockProgression = progressionOf({
      total: 3,
      done: 3,
      failed: ['2026-12-02', '2026-12-09'],
      retryFailed,
      exercises: [{ id: 1, name: 'Supino', entries: [{ date: '2026-12-16', weight: '40kg' }] }],
    });
    await render(<ProgressionList cycles={cycles} />);

    expect(screen.getByText('Supino')).toBeTruthy();
    expect(screen.getByText('A comparação pode estar incompleta.')).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar 2 sessões.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(retryFailed).toHaveBeenCalledTimes(1);
  });
});

describe('DIARY-33, DIARY-36: stored copy and partial failure together', () => {
  it('keeps one "Tentar de novo", the stored copy one, which reloads everything', async () => {
    const retryFailed = jest.fn();
    mockProgression = progressionOf({
      total: 3,
      done: 3,
      failed: ['2026-12-02'],
      retryFailed,
      source: 'cache',
      fetchedAt: Date.now() - 3 * 60_000,
    });
    await render(<ProgressionList cycles={cycles} />);

    expect(screen.getByText('Atualizado há 3 min')).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar 1 sessão.')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Tentar de novo' })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(retryFailed).not.toHaveBeenCalled();
    expect(mockUseProgression.mock.calls.length).toBeGreaterThan(1);
  });
});

describe('DIARY-36: stored copy', () => {
  it('shows "Atualizado há" when the sessions came from the stored copy', async () => {
    mockProgression = progressionOf({ total: 2, done: 2, source: 'cache', fetchedAt: Date.now() - 3 * 60_000 });
    await render(<ProgressionList cycles={cycles} />);

    expect(screen.getByText('Atualizado há 3 min')).toBeTruthy();
  });

  it('hides "Atualizado há" while the sessions are still loading', async () => {
    mockProgression = progressionOf({ loading: true, total: 2, done: 1, source: 'cache', fetchedAt: Date.now() - 3 * 60_000 });
    await render(<ProgressionList cycles={cycles} />);

    expect(screen.getByTestId('progression-loading')).toBeTruthy();
    expect(screen.queryByText(/Atualizado há/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  });
});

it('HARD-09: each choice has the minimum touch target', async () => {
  await render(<ProgressionList cycles={cycles} />);

  expect(field()).toHaveStyle({ minHeight: 44 });
  await openChoices();
  expect(choice('Treino A')).toHaveStyle({ minHeight: 44 });
});

describe('FREE-16: the free workout has no loads to compare', () => {
  it('is not listed', async () => {
    const free = { ...cycles[0].trainings[0], template_id: 99, name: 'Treino Livre', level: 0, free: true };
    await render(<ProgressionList cycles={[{ ...cycles[0], trainings: [...cycles[0].trainings, free] }]} />);

    await openChoices();
    expect(choice('Treino A')).toBeTruthy();
    expect(screen.queryByText(/Treino Livre/)).toBeNull();
  });
});
