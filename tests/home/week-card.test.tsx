import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { WeekCard } from '@/features/home/components/week-card';
import { weekDays, weekSummary } from '@/features/home/domain/week';
import type { ReadStatus } from '@/features/home/domain/today';

const TODAY = '2026-12-09'; // Wednesday: the week is Sunday 6 to Saturday 12
const DAYS = weekDays(TODAY);

function summary(scheduled: string[], done: string[] | null) {
  return weekSummary({ days: DAYS, today: TODAY, scheduled, done: done ? new Set(done) : null });
}

function show(week: ReturnType<typeof summary> | null, status: ReadStatus = 'ready', onRetry = jest.fn(), onPressDay = jest.fn()) {
  return render(<WeekCard status={status} week={week} onRetry={onRetry} onPressDay={onPressDay} />);
}

describe('HOME-08: markers and summary', () => {
  it('shows "Semana", "1 de 2 treinos" and seven markers in the order of the week with their initials', async () => {
    await show(summary(['2026-12-07', '2026-12-11'], ['2026-12-07']));

    expect(screen.getByRole('header', { name: 'Semana' })).toBeTruthy();
    expect(screen.getByText('1 de 2 treinos')).toBeTruthy();
    expect(screen.getAllByText(/^[DSTQ]$/).map((node) => node.props.children)).toEqual(['D', 'S', 'T', 'Q', 'Q', 'S', 'S']);
    expect(screen.getAllByLabelText(/^[a-zçáé-]+, \d+ de dezembro: /).map((node) => node.props.accessibilityLabel.split(',')[0])).toEqual([
      'domingo',
      'segunda-feira',
      'terça-feira',
      'quarta-feira',
      'quinta-feira',
      'sexta-feira',
      'sábado',
    ]);
  });

  it('each day has an accessibility label with the weekday, the date and its state', async () => {
    await show(summary(['2026-12-07', '2026-12-08', '2026-12-11'], ['2026-12-07']));

    expect(screen.getByLabelText('domingo, 6 de dezembro: sem treino')).toBeTruthy();
    expect(screen.getByLabelText('segunda-feira, 7 de dezembro: treino concluído')).toBeTruthy();
    expect(screen.getByLabelText('terça-feira, 8 de dezembro: treino perdido')).toBeTruthy();
    expect(screen.getByLabelText('quarta-feira, 9 de dezembro: hoje, sem treino')).toBeTruthy();
    expect(screen.getByLabelText('quinta-feira, 10 de dezembro: sem treino')).toBeTruthy();
    expect(screen.getByLabelText('sexta-feira, 11 de dezembro: treino agendado')).toBeTruthy();
    expect(screen.getByLabelText('sábado, 12 de dezembro: sem treino')).toBeTruthy();
  });

  it('a concluded day shows a check, a missed day a cross, and the others their day number, never color alone', async () => {
    await show(summary(['2026-12-07', '2026-12-08', '2026-12-11'], ['2026-12-07']));

    expect(screen.getAllByTestId('week-check', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getAllByTestId('week-cross', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.queryByText('7')).toBeNull(); // concluded: the check replaces the number
    expect(screen.queryByText('8')).toBeNull(); // missed: the cross replaces the number
    expect(screen.getByText('9')).toBeTruthy();
    expect(screen.getByText('11')).toBeTruthy();
  });
});

describe('HOME-08: today is bold, the blue circle is a scheduled training', () => {
  const style = (node: unknown) => StyleSheet.flatten((node as { props: { style: never } }).props.style) as Record<string, string>;
  const day = (label: RegExp) => screen.getByLabelText(label);
  const circle = (label: RegExp) => style(day(label).children[1]);
  const weight = (label: RegExp) => style(day(label).children[0]).fontFamily;
  const today = /^quarta-feira, 9 de dezembro: /;
  const friday = /^sexta-feira, 11 de dezembro: /;

  it('today without a training is only bold, with no circle', async () => {
    await show(summary(['2026-12-11'], []));

    expect(circle(today)).toMatchObject({ backgroundColor: 'transparent', borderColor: 'transparent' });
    expect(weight(today)).toBe('Inter_600SemiBold');
    expect(style(screen.getByText('9')).fontFamily).toBe('Inter_600SemiBold');
    expect(weight(friday)).toBe('Inter_400Regular');
    expect(style(screen.getByText('11')).fontFamily).toBe('Inter_400Regular');
  });

  it('today with a training has the same circle as any scheduled day, and bold text', async () => {
    await show(summary(['2026-12-09', '2026-12-11'], []));

    expect(screen.getByLabelText('quarta-feira, 9 de dezembro: hoje, treino agendado')).toBeTruthy();
    expect(circle(today)).toMatchObject({ backgroundColor: 'transparent', borderColor: circle(friday).borderColor });
    expect(circle(today).borderColor).not.toBe('transparent');
    expect(style(screen.getByText('9')).fontFamily).toBe('Inter_600SemiBold');
  });

  it('a concluded today is filled with the check, and its weekday stays bold', async () => {
    await show(summary(['2026-12-09'], ['2026-12-09']));

    expect(screen.getByLabelText('quarta-feira, 9 de dezembro: hoje, treino concluído')).toBeTruthy();
    expect(circle(today).backgroundColor).toBe(circle(today).borderColor);
    expect(screen.getByTestId('week-check', { includeHiddenElements: true })).toBeTruthy();
    expect(weight(today)).toBe('Inter_600SemiBold');
  });
});

describe('HOME-09: conclusion unknown', () => {
  it('shows "N treinos agendados" and no concluded or missed marker', async () => {
    await show(summary(['2026-12-07', '2026-12-08', '2026-12-11'], null));

    expect(screen.getByText('3 treinos agendados')).toBeTruthy();
    expect(screen.queryByText(/ de \d+ treino/)).toBeNull();
    expect(screen.queryByLabelText(/concluído|perdido/)).toBeNull();
    expect(screen.getByLabelText('segunda-feira, 7 de dezembro: treino agendado')).toBeTruthy();
    expect(screen.getByLabelText('terça-feira, 8 de dezembro: treino agendado')).toBeTruthy();
  });

  it('uses the singular for one workout', async () => {
    await show(summary(['2026-12-11'], null));

    expect(screen.getByText('1 treino agendado')).toBeTruthy();
  });
});

describe('HOME-11: nothing scheduled', () => {
  it('shows "Nenhum treino agendado esta semana." and never "0 de 0"', async () => {
    await show(summary([], []));

    expect(screen.getByText('Nenhum treino agendado esta semana.')).toBeTruthy();
    expect(screen.queryByText(/0 de 0/)).toBeNull();
  });

  it('also with an unknown conclusion', async () => {
    await show(summary([], null));

    expect(screen.getByText('Nenhum treino agendado esta semana.')).toBeTruthy();
  });
});

describe('HOME-08: singular of the summary', () => {
  it('"0 de 1 treino" for one scheduled and none concluded', async () => {
    await show(summary(['2026-12-11'], []));

    expect(screen.getByText('0 de 1 treino')).toBeTruthy();
  });
});

describe('HOME-10: loading and error', () => {
  it('loading shows an indicator and no numbers or markers', async () => {
    await show(null, 'loading');

    expect(screen.getByLabelText('Carregando semana')).toBeTruthy();
    expect(screen.queryByText(/treino/)).toBeNull();
    expect(screen.queryByText(/^[DSTQ]$/)).toBeNull();
  });

  it('error shows "Não foi possível carregar a semana." and "Tentar de novo", which retries, and no numbers', async () => {
    const onRetry = jest.fn();
    await show(null, 'error', onRetry);

    expect(screen.getByText('Não foi possível carregar a semana.')).toBeTruthy();
    expect(screen.queryByText(/ de \d+ treino|agendado/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

it('DIARY-40: an unfinished past day says "treino incompleto" with its own mark', async () => {
  await show(weekSummary({ days: DAYS, today: TODAY, scheduled: ['2026-12-08'], done: new Set(), started: new Set(['2026-12-08']) }));

  expect(screen.getByLabelText('terça-feira, 8 de dezembro: treino incompleto')).toBeTruthy();
  expect(screen.getAllByTestId('week-partial', { includeHiddenElements: true })).toHaveLength(1);
  expect(screen.queryByTestId('week-cross', { includeHiddenElements: true })).toBeNull();
  expect(screen.queryByTestId('week-check', { includeHiddenElements: true })).toBeNull();
});

it('UXS-28: each day is a button of at least 44 pt that asks to open it, and the card says so', async () => {
  const onPressDay = jest.fn();
  await show(summary(['2026-12-11'], []), 'ready', jest.fn(), onPressDay);

  expect(screen.getByText('Toque num dia para ver ou agendar.')).toBeTruthy();
  const day = screen.getByRole('button', { name: 'sexta-feira, 11 de dezembro: treino agendado' });
  expect(StyleSheet.flatten(day.props.style).minHeight).toBeGreaterThanOrEqual(44);
  await fireEvent.press(day);
  expect(onPressDay).toHaveBeenCalledWith('2026-12-11');
});
