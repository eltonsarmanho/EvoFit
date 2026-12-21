import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ScheduleDay } from '@/features/diary/components/schedule-day';
import type { DayScheduling } from '@/features/diary/use-day-scheduling';

const cycle = {
  cycle_id: 3,
  cycle_name: 'Ciclo 1',
  start_date: '2026-12-01',
  end_date: '2026-12-31',
  trainings: [{ template_id: 5, name: 'Treino A', level: 1, frequency: null, exercise_count: 2, scheduled_count: 0 }],
};
const open: DayScheduling = {
  state: 'open',
  closedText: '',
  cycles: [cycle],
  selected: null,
  online: true,
  stale: false,
  busy: false,
  message: null,
  onSchedule: jest.fn(),
  onRetry: jest.fn(),
};

jest.mock('@/features/diary/use-training-line', () => ({ useTrainingLine: () => () => '2 exercícios · ainda não feito' }));

const row = () => screen.getByRole('button', { name: 'Treino A, 2 exercícios · ainda não feito' });

describe('UXS-17, SCHD-20: one tap schedules', () => {
  it('each training is a button of at least the minimum touch size that asks for itself', async () => {
    await render(<ScheduleDay scheduling={open} />);

    expect(screen.getByText('Toque no treino para agendar.')).toBeTruthy();
    expect(StyleSheet.flatten(row().props.style).minHeight).toBeGreaterThanOrEqual(44);
    await fireEvent.press(row());
    expect(open.onSchedule).toHaveBeenCalledWith({ cycleId: 3, templateId: 5 });
  });

  it('offline nothing can be tapped and it says why', async () => {
    await render(<ScheduleDay scheduling={{ ...open, online: false }} />);

    expect(screen.getByText('Agendar precisa de internet.')).toBeTruthy();
    expect(row().props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('the one being scheduled says it is busy', async () => {
    await render(<ScheduleDay scheduling={{ ...open, busy: true, selected: { cycleId: 3, templateId: 5 } }} />);

    expect(row().props.accessibilityState).toMatchObject({ busy: true, disabled: true });
  });

  it('colors come only from the theme (no hexadecimal in the file)', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/diary/components/schedule-day.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});

describe('states that offer nothing', () => {
  it('loading shows nothing', async () => {
    await render(<ScheduleDay scheduling={{ ...open, state: 'loading' }} />);

    expect(screen.toJSON()).toBeNull();
  });

  it('closed shows its text and the result of a scheduling', async () => {
    await render(<ScheduleDay scheduling={{ ...open, state: 'closed', closedText: 'Nenhum ciclo ativo neste dia.', message: { ok: true, text: 'Treino agendado.' } }} />);

    expect(screen.getByText('Nenhum ciclo ativo neste dia.')).toBeTruthy();
    expect(screen.getByText('Treino agendado.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Agendar' })).toBeNull();
  });
});
