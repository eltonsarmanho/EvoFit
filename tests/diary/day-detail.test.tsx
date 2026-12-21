import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { palette } from '@/theme/tokens';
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
  executionsSource: 'network',
  fetchedAt: NOW.getTime(),
  heartRate: null,
  refetch: jest.fn(),
  ...extra,
});

type Props = Parameters<typeof DayDetail>[0];
const show = (detail: Props['detail'], date = '2026-12-02', onOpenTraining = jest.fn(), removal?: Props['removal']) =>
  render(<DayDetail date={date} detail={detail} onOpenTraining={onOpenTraining} removal={removal} />);
const removalOf = (extra: Partial<NonNullable<Props['removal']>> = {}): NonNullable<Props['removal']> => ({
  state: 'removable',
  online: true,
  busy: false,
  message: null,
  onRetry: jest.fn(),
  onRemove: jest.fn(),
  ...extra,
});
const colorOf = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never).color;

describe('DIARY-15..18: workout and loads', () => {
  it('shows the long date, the training type and the exercises in the given order with their loads', async () => {
    await show(ready());

    expect(screen.getByText('quarta-feira, 2 de dezembro de 2026')).toBeTruthy();
    expect(screen.getByText('Treino A')).toBeTruthy();
    expect(screen.getByText('Carga registrada: 40-45kg')).toBeTruthy();
    expect(screen.queryByText('Sem carga registrada')).toBeNull();
    expect(screen.getAllByText(/^(Supino|Remada)$/).map((node) => node.props.children)).toEqual(['Supino', 'Remada']);
  });

  it('never shows the suggested weight', async () => {
    await show(ready());

    expect(screen.queryByText('99kg', { exact: false })).toBeNull();
  });
});

describe('DIARY-23: "Iniciar treino"', () => {
  it('navigates with the date, also for a past date', async () => {
    const onOpen = jest.fn();
    await show(ready(), '2026-01-05', onOpen);
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    expect(onOpen).toHaveBeenCalledWith('2026-01-05');
  });
});

describe('UXS-22: a concluded day shares first and opens second', () => {
  const backgroundOf = (name: string) => StyleSheet.flatten(screen.getByRole('button', { name }).props.style).backgroundColor;

  it('"Compartilhar treino" is the main button and "Abrir treino" comes below it, as the secondary one', async () => {
    const onShare = jest.fn();
    await render(
      <DayDetail date="2026-12-02" detail={ready()} concluded share={{ state: 'done', onShare }} onOpenTraining={jest.fn()} />,
    );

    const labels = screen.getAllByRole('button').map((node) => node.props.accessibilityLabel);
    expect(labels.indexOf('Compartilhar treino')).toBeGreaterThan(-1);
    expect(labels.indexOf('Abrir treino')).toBe(labels.indexOf('Compartilhar treino') + 1);
    expect(backgroundOf('Compartilhar treino')).toBe(palette.light.primary);
    expect(backgroundOf('Compartilhar treino')).not.toBe(backgroundOf('Abrir treino'));
    await fireEvent.press(screen.getByRole('button', { name: 'Compartilhar treino' }));
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  it('without a share the day button stays the main one', async () => {
    await render(<DayDetail date="2026-12-02" detail={ready()} concluded onOpenTraining={jest.fn()} />);

    expect(screen.queryByRole('button', { name: 'Compartilhar treino' })).toBeNull();
    expect(backgroundOf('Abrir treino')).toBeTruthy();
  });
});

describe('the button of a concluded workout', () => {
  it('says "Abrir treino" instead of "Iniciar treino", and still opens the date', async () => {
    const onOpen = jest.fn();
    await render(<DayDetail date="2026-12-02" detail={ready()} concluded onOpenTraining={onOpen} />);

    expect(screen.queryByRole('button', { name: 'Iniciar treino' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir treino' }));
    expect(onOpen).toHaveBeenCalledWith('2026-12-02');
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
    expect(screen.queryByRole('button', { name: 'Iniciar treino' })).toBeNull();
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
    expect(screen.queryByRole('button', { name: 'Iniciar treino' })).toBeNull();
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

describe('DUNS-02..05: remove action', () => {
  const colors = palette.light;

  it('removable: the destructive button comes after "Iniciar treino" and calls onRemove', async () => {
    const removal = removalOf();
    await show(ready(), '2026-12-02', jest.fn(), removal);

    const labels = screen.getAllByRole('button').map((node) => node.props.accessibilityLabel);
    expect(labels.indexOf('Remover agendamento')).toBe(labels.indexOf('Iniciar treino') + 1);
    const button = screen.getByRole('button', { name: 'Remover agendamento' });
    expect(StyleSheet.flatten(button.props.style).borderColor).toBe(colors.danger);
    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Iniciar treino' }).props.style).backgroundColor).toBe(colors.primary);
    await fireEvent.press(button);
    expect(removal.onRemove).toHaveBeenCalledTimes(1);
  });

  it('loading shows neither the button nor the notice', async () => {
    await show(ready(), '2026-12-02', jest.fn(), removalOf({ state: 'loading' }));
    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
    expect(screen.queryByText('Este treino já tem exercícios registrados. Não pode ser desagendado.')).toBeNull();
  });

  it('unsupported: a muted explanation instead of the button (DUNS-03)', async () => {
    await show(ready(), '2026-12-02', jest.fn(), removalOf({ state: 'unsupported' }));

    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
    expect(colorOf(screen.getByText('Remover agendamento ainda não está disponível.'))).toBe(colors.textMuted);
    expect(screen.queryByText('Este treino já tem exercícios registrados. Não pode ser desagendado.')).toBeNull();
  });

  it('unknown_loads: a muted explanation instead of the button (DUNS-19)', async () => {
    await show(ready(), '2026-12-02', jest.fn(), removalOf({ state: 'unknown_loads' }));

    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
    expect(colorOf(screen.getByText('Não foi possível confirmar as cargas do dia. Tente de novo mais tarde.'))).toBe(colors.textMuted);
  });

  it('unconfirmed: a muted explanation instead of the button (DUNS-20)', async () => {
    await show(ready(), '2026-12-02', jest.fn(), removalOf({ state: 'unconfirmed' }));

    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
    expect(colorOf(screen.getByText('Não foi possível confirmar agora. Tente de novo mais tarde.'))).toBe(colors.textMuted);
  });

  it('unconfirmed: one "Tentar de novo" reloads the day and cycle-trainings (DUNS-20)', async () => {
    const detail = ready();
    const removal = removalOf({ state: 'unconfirmed' });
    await show(detail, '2026-12-02', jest.fn(), removal);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(screen.getAllByRole('button', { name: 'Tentar de novo' })).toHaveLength(1);
    expect(detail.refetch).toHaveBeenCalledTimes(1);
    expect(removal.onRetry).toHaveBeenCalledTimes(1);
  });

  it('unconfirmed with the copy label or the loads warning: still one "Tentar de novo"', async () => {
    await show(ready({ source: 'cache' }), '2026-12-02', jest.fn(), removalOf({ state: 'unconfirmed' }));
    expect(screen.getAllByRole('button', { name: 'Tentar de novo' })).toHaveLength(1);
    await screen.unmount();

    await show(ready({ loadsFailed: true }), '2026-12-02', jest.fn(), removalOf({ state: 'unconfirmed' }));
    expect(screen.getAllByRole('button', { name: 'Tentar de novo' })).toHaveLength(1);
  });

  it.each([
    ['the copy label', { source: 'cache' as const }],
    ['the loads warning', { loadsFailed: true }],
  ])('unconfirmed: the "Tentar de novo" of %s reloads the day and cycle-trainings too (DUNS-20)', async (_name, overrides) => {
    const detail = ready(overrides);
    const removal = removalOf({ state: 'unconfirmed' });
    await show(detail, '2026-12-02', jest.fn(), removal);

    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(detail.refetch).toHaveBeenCalledTimes(1);
    expect(removal.onRetry).toHaveBeenCalledTimes(1);
  });

  it.each(['removable', 'concluded', 'unsupported'] as const)('%s: no "Tentar de novo"', async (state) => {
    await show(ready(), '2026-12-02', jest.fn(), removalOf({ state }));

    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
  });

  it.each(['loading', 'none'] as const)('%s: neither text nor button', async (state) => {
    await show(ready(), '2026-12-02', jest.fn(), removalOf({ state }));

    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
    expect(screen.queryByText('Remover agendamento ainda não está disponível.')).toBeNull();
    expect(screen.queryByText('Não foi possível confirmar as cargas do dia. Tente de novo mais tarde.')).toBeNull();
    expect(screen.queryByText('Este treino já tem exercícios registrados. Não pode ser desagendado.')).toBeNull();
  });

  it('no removal prop shows no action', async () => {
    await show(ready());
    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
  });

  it('concluded: a muted notice instead of the button', async () => {
    await show(ready(), '2026-12-02', jest.fn(), removalOf({ state: 'concluded' }));

    expect(screen.queryByRole('button', { name: 'Remover agendamento' })).toBeNull();
    expect(colorOf(screen.getByText('Este treino já tem exercícios registrados. Não pode ser desagendado.'))).toBe(colors.textMuted);
  });

  it('busy: the button is loading and blocks the tap (DUNS-09)', async () => {
    const removal = removalOf({ busy: true });
    await show(ready(), '2026-12-02', jest.fn(), removal);

    const button = screen.getByRole('button', { name: 'Remover agendamento' });
    expect(button.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    await fireEvent.press(button);
    expect(removal.onRemove).not.toHaveBeenCalled();
  });

  it('offline: the button is disabled and the text is visible without tapping (DUNS-10)', async () => {
    const removal = removalOf({ online: false });
    await show(ready(), '2026-12-02', jest.fn(), removal);

    expect(screen.getByText('Remover precisa de internet.')).toBeTruthy();
    const button = screen.getByRole('button', { name: 'Remover agendamento' });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(button);
    expect(removal.onRemove).not.toHaveBeenCalled();
  });

  it('online shows no offline text', async () => {
    await show(ready(), '2026-12-02', jest.fn(), removalOf());
    expect(screen.queryByText('Remover precisa de internet.')).toBeNull();
  });
});

describe('DUNS-11, DUNS-14: result message', () => {
  const colors = palette.light;
  const none = { status: 'none', heartRate: null, refetch: jest.fn() } as const;

  it('success shows an alert in the success color, also when the day is already empty', async () => {
    await show(none, '2026-12-02', jest.fn(), removalOf({ state: 'none', message: { ok: true, text: 'Agendamento removido.' } }));

    const message = screen.getByRole('alert');
    expect(message).toHaveTextContent('Agendamento removido.');
    expect(colorOf(message)).toBe(colors.success);
    expect(screen.getByText('Nenhum treino agendado para este dia.')).toBeTruthy();
  });

  it('failure shows an alert in the danger color and keeps the button', async () => {
    await show(ready(), '2026-12-02', jest.fn(), removalOf({ message: { ok: false, text: 'Não foi possível remover o agendamento. Tente de novo.' } }));

    expect(colorOf(screen.getByRole('alert'))).toBe(colors.danger);
    expect(screen.getByRole('button', { name: 'Remover agendamento' })).toBeTruthy();
  });
});

describe('theme', () => {
  it('colors come only from the theme', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/diary/components/day-detail.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});

describe('DIARY-22: a workout done without a watch', () => {
  const exercise = { id: 1, exercise_name: 'Supino', category: null, details: null, weight: '88kg', last_session_weight: null, last_session_date: null, planned_sets: 3, planned_reps: '10', urls: null, order: 1 };
  const MESSAGE = 'Atividade registrada sem frequência cardíaca';
  const noWatch = { date: '2026-12-02', has_heart_rate_data: false };

  it.each([
    ['registered', { kind: 'registered', text: '40kg', sets: 3 }],
    ['pending', { kind: 'pending', text: '40kg', sets: 3 }],
  ] as const)('a %s load counts as trained', async (_name, load) => {
    await show(ready({ heartRate: noWatch, rows: [{ exercise, load }] }));

    expect(screen.getByText(MESSAGE)).toBeTruthy();
  });

  it.each([
    ['none', { kind: 'none' }],
    ['unknown', { kind: 'unknown' }],
  ] as const)('a %s load does not claim a workout', async (_name, load) => {
    await show(ready({ heartRate: noWatch, rows: [{ exercise, load }] }));

    expect(screen.queryByText(MESSAGE)).toBeNull();
  });

  it('one registered exercise among others is enough to count as trained', async () => {
    const rows = [
      { exercise, load: { kind: 'none' } as const },
      { exercise: { ...exercise, id: 2, exercise_name: 'Remada', category: 'Costas' }, load: { kind: 'registered', text: '30kg', sets: 3 } as const },
    ];
    await show(ready({ heartRate: noWatch, rows }));

    expect(screen.getByText(MESSAGE)).toBeTruthy();
    expect(screen.getByText('Músculo trabalhado: Costas')).toBeTruthy(); // DIARY-17
  });

  it('shows no zone for it, even if one came with the day', async () => {
    const rows = [{ exercise, load: { kind: 'registered', text: '30kg', sets: 3 } as const }];
    await show(ready({ heartRate: { ...noWatch, intensity_zone: 'Zona 3' }, rows }));

    expect(screen.getByText(MESSAGE)).toBeTruthy();
    expect(screen.queryByText('Zona 3')).toBeNull();
  });
});
