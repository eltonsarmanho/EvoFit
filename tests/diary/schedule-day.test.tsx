import fs from 'fs';
import path from 'path';

import { render, screen } from '@testing-library/react-native';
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
  onSelect: jest.fn(),
  onSchedule: jest.fn(),
  onRetry: jest.fn(),
};

describe('SCHD-20: the choice', () => {
  it('each option is a radio of at least the minimum touch size and a mark besides the color says which is chosen', async () => {
    await render(<ScheduleDay scheduling={{ ...open, selected: { cycleId: 3, templateId: 5 } }} />);

    const option = screen.getByRole('radio', { name: 'Treino A, nível 1' });
    expect(StyleSheet.flatten(option.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(option.props.accessibilityState).toMatchObject({ checked: true });
    expect(StyleSheet.flatten(option.props.style).borderWidth).toBe(2);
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
