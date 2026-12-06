import { render, screen } from '@testing-library/react-native';

import { MonthSummary } from '@/features/diary/components/month-summary';

describe('DIARY-10: month summary', () => {
  it('shows "Treinos agendados: N" and "Atividades: M"', async () => {
    await render(<MonthSummary summary={{ total_days_scheduled: 12, total_activities: 5 }} />);

    expect(screen.getByText('Treinos agendados: 12')).toBeTruthy();
    expect(screen.getByText('Atividades: 5')).toBeTruthy();
  });

  it('shows zeros as numbers', async () => {
    await render(<MonthSummary summary={{ total_days_scheduled: 0, total_activities: 0 }} />);

    expect(screen.getByText('Treinos agendados: 0')).toBeTruthy();
    expect(screen.getByText('Atividades: 0')).toBeTruthy();
  });

  it('never shows total_workouts_logged nor completion_rate even when they are present', async () => {
    const summary = { total_days_scheduled: 12, total_activities: 5, total_workouts_logged: 777, completion_rate: 0.8123 };
    await render(<MonthSummary summary={summary} />);

    expect(screen.queryByText(/777/)).toBeNull();
    expect(screen.queryByText(/0[.,]8/)).toBeNull();
    expect(screen.queryByText(/80|81/)).toBeNull();
  });

  it('renders nothing without a summary', async () => {
    await render(<MonthSummary summary={undefined} />);

    expect(screen.toJSON()).toBeNull();
  });
});
